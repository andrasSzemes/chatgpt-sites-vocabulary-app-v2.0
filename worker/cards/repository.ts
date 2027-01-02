import { batch, query } from "#database";
import { correctionPeriodMs } from "../../appSettings";
import type { Highlight, ReadingSelection } from "./types";
import { sourceContext } from "./utils/sourceContext";

type ReadingSource = ReadingSelection & { id: string; type: "reading" };
type Reading = { text: string; target_language: string };

async function findHighlight(readingId: string, cardId: string): Promise<Highlight | null> {
  const [row] = await query(`
    SELECT h.value AS highlight
    FROM readings AS r, json_each(r.highlights) AS h
    WHERE r.id = ? AND h.value ->> 'card_id' = ?
  `, readingId, cardId) as { highlight: string }[];
  return row ? JSON.parse(row.highlight) : null;
}

export async function createCard(id: string, source: ReadingSource) {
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

export async function getCardList(topicId: string, language: string) {
  const [topic] = await query("SELECT title FROM topics WHERE id = ?", topicId);
  if (!topic) return null;

  const cards = await query(`
    SELECT id, COALESCE(NULLIF(expression_normalized, ''), expression) AS expression,
      expression_difficulty AS level, context, focus_start AS focusStart, focus_end AS focusEnd,
      expression_translation, context_translation, translation_language
    FROM cards
    WHERE topic_id = ? AND target_language = ? AND status = 'ai_completed'
    ORDER BY created_at, id
  `, topicId, language);
  return { topic, cards };
}
