import { query } from "#database";
import { correctionPeriodMs } from "../../appSettings";

// Only these two internal table names are interpolated into SQL.
type Queue = "readings" | "cards";

export const attemptTimeout = 60 * 60 * 1000;
export const maxAttempts = 3;

export async function recoverExpired(table: Queue, now: number) {
  await query(`
    UPDATE ${table} SET status = CASE WHEN generation_attempts >= ? THEN 'ai_failed' ELSE 'ai_pending' END,
      last_generation_error = 'Timeout', updated_at = worker_started_at + ?,
      worker_task_id = NULL, worker_started_at = NULL
    WHERE status = 'ai_processing' AND worker_started_at <= ?
  `, maxAttempts, attemptTimeout, now - attemptTimeout);
}

export async function claimJobs(table: Queue, batchId: string, now: number, batchLimit: number) {
  const cutoff = table === "cards" ? now - correctionPeriodMs : now;
  // Recheck the active batch in the write itself. Two tabs may tick together.
  const claimed = await query(`
    WITH retry AS (
      SELECT id FROM ${table}
      WHERE status = 'ai_pending' AND created_at <= ? AND generation_attempts > 0 AND generation_attempts < ?
      ORDER BY (last_generation_error = 'Timeout') DESC, updated_at, id
      LIMIT 1
    ), candidates AS (
      SELECT id, 0 AS priority, created_at FROM ${table} WHERE id IN (SELECT id FROM retry)
      UNION ALL
      SELECT id, 1, created_at FROM ${table} WHERE status = 'ai_pending' AND created_at <= ? AND generation_attempts = 0
      ORDER BY priority, created_at, id LIMIT ?
    )
    UPDATE ${table} SET status = 'ai_processing', worker_task_id = ?, worker_started_at = ?,
      generation_attempts = generation_attempts + 1, updated_at = ?
    WHERE status = 'ai_pending' AND id IN (SELECT id FROM candidates)
      AND NOT EXISTS (SELECT 1 FROM ${table} WHERE status = 'ai_processing')
    RETURNING id
  `, cutoff, maxAttempts, cutoff, batchLimit, batchId, now, now);
  return claimed.length;
}
