import { query } from "#database";
import type { buildReading } from "./utils/buildReading";
import { batchLimit, type ReadingSubmission } from "./contract";
import { attemptTimeout, maxAttempts, claimJobs } from "../queue";

type Job = {
  id: string;
  topic_id: string;
  target_language: string;
  level: string;
  topic_title: string;
  topic_description: string;
};

export async function claimBatch(batchId: string, now: number) {
  const claimed = await claimJobs("readings", batchId, now, batchLimit);
  if (!claimed) return [];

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

export async function saveResult(input: ReadingSubmission, { reading, error }: Outcome) {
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
