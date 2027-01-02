import { batch, query } from "#database";
import { correctionPeriodMs } from "../../appSettings";
import type { Highlight, TextSelection } from "./types";
import { sourceContext } from "./utils/sourceContext";
import { getTopic } from "../topics/repository";

type SelectionSource = TextSelection & { id: string; type: "reading" | "card" };
type Reading = { text: string; target_language: string };

async function findHighlight(readingId: string, cardId: string): Promise<Highlight | null> {
  const [row] = await query(`
    SELECT h.value AS highlight
    FROM readings AS r, json_each(r.highlights) AS h
    WHERE r.id = ? AND h.value ->> 'card_id' = ?
  `, readingId, cardId) as { highlight: string }[];
  return row ? JSON.parse(row.highlight) : null;
}

export async function createCard(id: string, source: SelectionSource) {
  if (source.type === "card") return createFromExample(id, source);
  return createFromReading(id, source);
}

async function createFromReading(id: string, source: SelectionSource) {
  const [reading] = await query(`
    SELECT text, target_language FROM readings
    WHERE id = ? AND status = 'ai_completed'
  `, source.id) as Reading[];
  if (!reading) return "missing";
  const selection = sourceContext(reading.text, source);
  if (!selection) return "invalid";

  const { start, end, expression, context, focusStart, focusEnd } = selection;
  const now = Date.now();
  const highlight = { card_id: id, start, end, expression, created_at: now };

  // D1 executes the batch as one transaction. Only a new insert can append a highlight.
  const [inserted] = await batch([
    [`INSERT INTO cards (
        id, expression, source_context, source_focus_start, source_focus_end,
        target_language, translation_language, topic_id, created_at, updated_at
      )
      SELECT ?, ?, ?, ?, ?, target_language, ?, topic_id, ?, ?
      FROM readings WHERE id = ? AND status = 'ai_completed'
        AND NOT EXISTS (SELECT 1 FROM json_each(highlights) WHERE value ->> 'card_id' = ?)
      ON CONFLICT(id) DO NOTHING RETURNING id`,
      id, expression, context, focusStart, focusEnd, reading.target_language === "hu" ? "en" : "hu",
      now, now, source.id, id],
    [`UPDATE readings SET highlights = json_insert(highlights, '$[#]', json(?)), updated_at = ?
      WHERE id = ? AND changes() = 1`, JSON.stringify(highlight), now, source.id],
  ]);
  if (inserted.length) return highlight;

  // A retry after a lost response must reuse the original correction period.
  const saved = await findHighlight(source.id, id);
  if (!saved || saved.start !== start || saved.end !== end || saved.expression !== expression) return "conflict";
  return saved;
}

export async function withdrawCard(readingId: string, cardId: string) {
  const now = Date.now();
  const [deleted] = await batch([
    [`DELETE FROM cards
      WHERE id = ? AND status = 'ai_pending' AND created_at > ?
        AND EXISTS (
          SELECT 1 FROM readings AS r, json_each(r.highlights) AS h
          WHERE r.id = ? AND r.status IN ('ai_completed', 'finished')
            AND h.value ->> 'card_id' = cards.id
        )
      RETURNING id`, cardId, now - correctionPeriodMs, readingId],
    // Resolve the array index at write time. Other removals may have shifted the saved item.
    [`UPDATE readings SET highlights = json_remove(highlights, (
        SELECT '$[' || key || ']' FROM json_each(highlights) WHERE value ->> 'card_id' = ?
      )), updated_at = ?
      WHERE id = ? AND changes() = 1`, cardId, now, readingId],
  ]);
  if (deleted.length) return "removed";

  const highlight = await findHighlight(readingId, cardId);
  return highlight ? "locked" : "missing";
}

// A card example keeps its extra marks in the open list only. The new card owns its source snapshot.
async function createFromExample(id: string, source: SelectionSource) {
  const [parent] = await query(`
    SELECT context FROM cards WHERE id = ? AND status = 'ai_completed'
  `, source.id) as { context: string | null }[];
  if (!parent?.context) return "missing";
  const selection = sourceContext(parent.context, source);
  if (!selection) return "invalid";

  const { start, end, expression, context, focusStart, focusEnd } = selection;
  const now = Date.now();
  const [inserted] = await query(`
    INSERT INTO cards (
      id, expression, source_context, source_focus_start, source_focus_end,
      target_language, translation_language, topic_id, created_at, updated_at
    )
    SELECT ?, ?, ?, ?, ?, target_language, translation_language, topic_id, ?, ?
    FROM cards WHERE id = ? AND status = 'ai_completed' AND context = ?
    ON CONFLICT(id) DO NOTHING RETURNING created_at
  `, id, expression, context, focusStart, focusEnd, now, now, source.id, parent.context) as { created_at: number }[];
  if (inserted) return { card_id: id, start, end, expression, created_at: inserted.created_at };

  // A retry must match the saved selection and keep its original 60-second window.
  const [saved] = await query(`
    SELECT c.created_at FROM cards AS c JOIN cards AS parent ON parent.id = ?
    WHERE c.id = ? AND c.id <> parent.id
      AND c.topic_id = parent.topic_id AND c.target_language = parent.target_language
      AND c.expression = ? AND c.source_context = ? AND c.source_focus_start = ? AND c.source_focus_end = ?
  `, source.id, id, expression, context, focusStart, focusEnd) as { created_at: number }[];
  if (!saved) return "conflict";
  return { card_id: id, start, end, expression, created_at: saved.created_at };
}

export async function withdrawExampleCard(parentId: string, cardId: string) {
  // Example selections have no persistent parent ID. Match their saved context and
  // exclude cards attached to a reading, even if it happens to contain the same sentence.
  const deleted = await query(`
    DELETE FROM cards
    WHERE id = ? AND status = 'ai_pending' AND created_at > ?
      AND EXISTS (
        SELECT 1 FROM cards AS parent WHERE parent.id = ? AND parent.status = 'ai_completed'
          AND parent.topic_id = cards.topic_id AND parent.target_language = cards.target_language
          AND instr(parent.context, cards.source_context) > 0
      )
      AND NOT EXISTS (
        SELECT 1 FROM readings AS r, json_each(r.highlights) AS h
        WHERE r.topic_id = cards.topic_id AND h.value ->> 'card_id' = cards.id
      )
    RETURNING id
  `, cardId, Date.now() - correctionPeriodMs, parentId);
  if (deleted.length) return "removed";

  const [card] = await query("SELECT id FROM cards WHERE id = ?", cardId);
  return card ? "locked" : "missing";
}

export async function getCardList(topicId: string) {
  const topic = await getTopic(topicId);
  if (!topic) return null;

  const cards = await query(`
    SELECT id, COALESCE(NULLIF(expression_normalized, ''), expression) AS expression,
      expression_difficulty AS level, context, focus_start AS focusStart, focus_end AS focusEnd,
      expression_translation, context_translation, translation_language
    FROM cards
    WHERE topic_id = ? AND status = 'ai_completed'
    ORDER BY created_at, id
  `, topicId);
  const { title, target_language } = topic;
  return { topic: { title, target_language }, cards };
}

export async function deleteCard(id: string) {
  // A completed card's original highlight is part of the learner's reading history.
  const deleted = await query("DELETE FROM cards WHERE id = ? AND status = 'ai_completed' RETURNING id", id);
  return deleted.length > 0;
}

export async function regenerateCard(id: string) {
  const updated = await query(`
    UPDATE cards SET status = 'ai_pending', updated_at = ?,
      expression_normalized = NULL, expression_difficulty = NULL,
      context = NULL, focus_start = NULL, focus_end = NULL,
      expression_translation = NULL, context_translation = NULL,
      worker_task_id = NULL, worker_started_at = NULL,
      generation_attempts = 0, last_generation_error = NULL
    WHERE id = ? AND status = 'ai_completed' RETURNING id
  `, Date.now(), id);
  return updated.length > 0;
}

export async function approveCard(id: string) {
  const updated = await query(`
    UPDATE cards SET status = 'anki_ready', updated_at = ?
    WHERE id = ? AND status = 'ai_completed' RETURNING id
  `, Date.now(), id);
  return updated.length > 0;
}

export async function markCardsAsSaved(cardIds: string[]) {
  // Read the resulting statuses in the same transaction so retries report the same saved IDs.
  const ids = JSON.stringify(cardIds);
  const [, rows] = await batch([
    [`UPDATE cards SET status = 'anki_saved', updated_at = ?
      WHERE status = 'anki_ready' AND id IN (SELECT value FROM json_each(?))`, Date.now(), ids],
    [`SELECT requested.value AS id, cards.status
      FROM json_each(?) AS requested LEFT JOIN cards ON cards.id = requested.value
      ORDER BY requested.key`, ids],
  ]);

  const saved: string[] = [];
  const notFound: string[] = [];
  const wrongStatus: { id: string; status: string }[] = [];
  for (const { id, status } of rows as { id: string; status: string | null }[]) {
    if (status === "anki_saved") saved.push(id);
    else if (status === null) notFound.push(id);
    else wrongStatus.push({ id, status });
  }
  return { saved, not_found: notFound, wrong_status: wrongStatus };
}
