import { query } from "#database";
import { getTopic } from "../topics/repository";

export async function getLibrary(topicId: string) {
  const topic = await getTopic(topicId);
  if (!topic) return null;

  const readings = await query(`
    SELECT id, title, difficulty_level AS level, json_array_length(highlights) > 0 AS in_progress
    FROM readings
    WHERE topic_id = ? AND status = 'ai_completed'
    ORDER BY in_progress DESC, created_at, id
  `, topicId) as { in_progress: number }[];

  const { title, target_language } = topic;
  return {
    topic: { title, target_language },
    readings: readings.map(row => ({ ...row, in_progress: Boolean(row.in_progress) })),
  };
}

export async function getReading(topicId: string, id: string) {
  const [row] = await query(`
    SELECT r.title, r.difficulty_level AS level, r.text, t.title AS topic,
      r.target_language, r.translations, r.highlights
    FROM readings AS r JOIN topics AS t ON t.id = r.topic_id
    WHERE r.topic_id = ? AND r.id = ? AND r.status = 'ai_completed'
  `, topicId, id) as { target_language: string; translations: string; highlights: string }[];
  if (!row) return null;
  return {
    ...row,
    translation_language: row.target_language === "hu" ? "en" : "hu",
    translations: JSON.parse(row.translations),
    highlights: JSON.parse(row.highlights),
  };
}

export async function closeReading(topicId: string, id: string, status: "finished" | "discarded") {
  const now = Date.now();
  // Only accept the action that matches the saved highlights, including changes from another tab.
  const [updated] = await query(`
    UPDATE readings SET status = ?, updated_at = ?, finished_at = ?
    WHERE topic_id = ? AND id = ? AND status = 'ai_completed'
      AND (json_array_length(highlights) > 0) = ?
    RETURNING id
  `, status, now, status === "finished" ? now : null, topicId, id, status === "finished" ? 1 : 0);
  return Boolean(updated);
}

export function getInventory(topicId: string) {
  return query(`
    SELECT difficulty_level AS level,
      COUNT(CASE WHEN status = 'ai_completed' THEN 1 END) AS available,
      COUNT(CASE WHEN status IN ('ai_pending', 'ai_processing') THEN 1 END) AS generating
    FROM readings
    WHERE topic_id = ?
    GROUP BY difficulty_level
  `, topicId);
}

type ReadingRequest = { id: string; level: string };

export async function requestReadings(topicId: string, readings: ReadingRequest[]) {
  const now = Date.now();
  const payload = JSON.stringify(readings);
  // Claim the whole selection in one statement, even if two submissions arrive together.
  const rows = await query(`
    WITH requested AS (
      SELECT json_extract(value, '$.id') AS id, json_extract(value, '$.level') AS level
      FROM json_each(?)
    )
    INSERT INTO readings (id, topic_id, target_language, difficulty_level, created_at, updated_at)
    SELECT r.id, t.id, t.target_language, r.level, ?, ?
    FROM topics AS t CROSS JOIN requested AS r
    WHERE t.id = ? AND NOT EXISTS (
      SELECT 1 FROM requested JOIN readings USING (id)
    )
    RETURNING id
  `, payload, now, now, topicId);
  if (rows.length) return "created";

  // A retry can arrive after generation has already started or finished.
  const [topic] = await query(`
    SELECT COUNT(r.id) AS matches
    FROM topics AS t CROSS JOIN json_each(?) AS item
    LEFT JOIN readings AS r ON r.id = json_extract(item.value, '$.id')
      AND r.topic_id = t.id
      AND r.difficulty_level = json_extract(item.value, '$.level')
    WHERE t.id = ?
    GROUP BY t.id
  `, payload, topicId) as { matches: number }[];
  if (!topic) return "missing";
  return topic.matches === readings.length ? "replayed" : "conflict";
}
