import { query } from "#database";
import type { buildReading } from "./utils/buildReading";
import { batchLimit, type Submission } from "./contract";

const attemptTimeout = 60 * 60 * 1000;
const maxAttempts = 3;

export async function recoverExpiredReadings(now: number) {
  await query(`
    UPDATE readings SET status = CASE WHEN generation_attempts >= ? THEN 'ai_failed' ELSE 'ai_pending' END,
      last_generation_error = 'Timeout', updated_at = worker_started_at + ?,
      worker_task_id = NULL, worker_started_at = NULL
    WHERE status = 'ai_processing' AND worker_started_at <= ?
  `, maxAttempts, attemptTimeout, now - attemptTimeout);
}

type Job = {
  id: string;
  topic_id: string;
  target_language: string;
  level: string;
  topic_title: string;
  topic_description: string;
};

export async function claimBatch(batchId: string, now: number) {
  // Recheck the active batch in the write itself. Two tabs may tick together.
  const claimed = await query(`
    WITH retry AS (
      SELECT id FROM readings
      WHERE status = 'ai_pending' AND generation_attempts > 0 AND generation_attempts < ?
      ORDER BY (last_generation_error = 'Timeout') DESC, updated_at, id
      LIMIT 1
    ), candidates AS (
      SELECT id, 0 AS priority, created_at FROM readings WHERE id IN (SELECT id FROM retry)
      UNION ALL
      SELECT id, 1, created_at FROM readings WHERE status = 'ai_pending' AND generation_attempts = 0
      ORDER BY priority, created_at, id LIMIT ?
    )
    UPDATE readings SET status = 'ai_processing', worker_task_id = ?, worker_started_at = ?,
      generation_attempts = generation_attempts + 1, updated_at = ?
    WHERE status = 'ai_pending' AND id IN (SELECT id FROM candidates)
      AND NOT EXISTS (SELECT 1 FROM readings WHERE status = 'ai_processing')
    RETURNING id
  `, maxAttempts, batchLimit, batchId, now, now);
  if (!claimed.length) return [];

  return await query(`
    SELECT r.id, r.topic_id, r.target_language, r.difficulty_level AS level,
      substr(t.title, 1, 300) AS topic_title,
      coalesce(substr(t.description, 1, 3000), '') AS topic_description
    FROM readings AS r JOIN topics AS t ON t.id = r.topic_id
    WHERE r.worker_task_id = ? AND r.status = 'ai_processing'
    ORDER BY r.created_at, r.id
  `, batchId) as Job[];
}

type Outcome =
  | { reading: ReturnType<typeof buildReading>; error: null }
  | { reading: null; error: string };

type ReadingStatus = "ai_completed" | "ai_pending" | "ai_failed";

export async function saveResult(input: Submission, { reading, error }: Outcome) {
  const { batch_id, reading_id, topic_id } = input;
  const now = Date.now();
  const [saved] = await query(`
    UPDATE readings SET title = ?, text = ?, translations = ?, last_generation_error = ?,
      status = CASE WHEN ? IS NULL THEN 'ai_completed'
                    WHEN generation_attempts >= ? THEN 'ai_failed' ELSE 'ai_pending' END,
      worker_task_id = CASE WHEN ? IS NULL THEN worker_task_id ELSE NULL END,
      worker_started_at = NULL, updated_at = ?
    WHERE id = ? AND topic_id = ? AND worker_task_id = ?
      AND status = 'ai_processing' AND worker_started_at > ?
    RETURNING status
  `, reading?.title ?? null, reading?.text ?? null, reading?.translations ?? null,
    error, error, maxAttempts, error, now,
    reading_id, topic_id, batch_id, now - attemptTimeout) as { status: ReadingStatus }[];
  if (saved) return saved.status;

  // A concurrent delivery may have completed this exact attempt first.
  const [duplicate] = await query(`
    SELECT 1 FROM readings
    WHERE id = ? AND topic_id = ? AND worker_task_id = ? AND status = 'ai_completed'
  `, reading_id, topic_id, batch_id);
  return duplicate ? "already saved" : "stale";
}
