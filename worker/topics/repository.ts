import { batch, query } from "#database";

type TopicInput = {
  title: string;
  description: string | null;
};

// Counts use the selected language. Discarding a topic affects every language.
// Each subquery builds the set of blocked topic IDs once for the whole list.
const discardBlocker = `
  CASE
    WHEN t.id IN (
      SELECT topic_id FROM readings WHERE status NOT IN ('discarded', 'finished')
    ) THEN 'reading'
    WHEN t.id IN (SELECT topic_id FROM cards) THEN 'card'
  END
`;

export async function listTopics(language: string) {
  // Aggregate cards before joining readings so each record contributes exactly once.
  const rows = await query(`
    WITH card_counts AS (
      SELECT topic_id,
        COUNT(CASE WHEN status IN ('anki_ready', 'anki_saved') THEN 1 END) AS finished,
        COUNT(CASE WHEN status IN ('ai_pending', 'ai_processing') THEN 1 END) AS preparing,
        COUNT(CASE WHEN status = 'ai_completed' THEN 1 END) AS available
      FROM cards
      WHERE target_language = ?
      GROUP BY topic_id
    )
    SELECT t.id, t.title, t.description,
      json_object(
        'finished', COUNT(CASE WHEN r.status = 'finished' THEN 1 END),
        'preparing', COUNT(CASE WHEN r.status IN ('ai_pending', 'ai_processing') THEN 1 END),
        'available', COUNT(CASE WHEN r.status = 'ai_completed' THEN 1 END)
      ) AS readingCounts,
      json_object(
        'finished', COALESCE(c.finished, 0),
        'preparing', COALESCE(c.preparing, 0),
        'available', COALESCE(c.available, 0)
      ) AS cardCounts,
      ${discardBlocker} AS discardBlocker
    FROM topics AS t
    LEFT JOIN card_counts AS c ON c.topic_id = t.id
    LEFT JOIN readings AS r ON r.topic_id = t.id AND r.target_language = ?
    GROUP BY t.id
    ORDER BY t.updated_at DESC, t.title COLLATE NOCASE, t.id
  `, language, language) as { readingCounts: string; cardCounts: string }[];

  return rows.map(row => ({
    ...row,
    readingCounts: JSON.parse(row.readingCounts),
    cardCounts: JSON.parse(row.cardCounts),
  }));
}

export async function createTopic({ title, description }: TopicInput) {
  const now = Date.now();
  await query(`
    INSERT INTO topics (id, title, description, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `, crypto.randomUUID(), title, description, now, now);
  return { title, description };
}

export async function updateTopic(id: string, { title, description }: TopicInput) {
  const now = Date.now();
  const [updated] = await query(`
    UPDATE topics
    SET title = ?, description = ?,
        updated_at = CASE WHEN title = ? AND description IS ? THEN updated_at ELSE ? END
    WHERE id = ?
    RETURNING title, description
  `, title, description, title, description, now, id);
  return updated;
}

export async function discardTopic(id: string) {
  const eligibleTopic = `SELECT t.id FROM topics AS t WHERE t.id = ? AND (${discardBlocker}) IS NULL`;
  const [, deleted] = await batch([
    [`DELETE FROM readings WHERE topic_id IN (${eligibleTopic})`, id],
    [`DELETE FROM topics WHERE id IN (${eligibleTopic}) RETURNING id`, id],
  ]);
  if (deleted.length) return "deleted";

  const [topic] = await query("SELECT 1 FROM topics WHERE id = ?", id);
  return topic ? "blocked" : "missing";
}
