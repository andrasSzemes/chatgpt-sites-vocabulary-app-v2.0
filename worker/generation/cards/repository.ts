import { query } from "#database";
import { attemptTimeout, claimJobs, maxAttempts } from "../queue";
import { batchLimit, type CardSubmission } from "./contract";
import type { buildCard } from "./utils/buildCard";

export async function claimBatch(batchId: string, now: number) {
  const claimed = await claimJobs("cards", batchId, now, batchLimit);
  if (!claimed) return [];
  return query(`
    SELECT c.id AS card_id, c.topic_id, c.target_language, c.translation_language,
      c.expression, c.source_context, c.source_focus_start, c.source_focus_end,
      substr(t.title, 1, 300) AS topic_title, coalesce(substr(t.description, 1, 3000), '') AS topic_description
    FROM cards AS c JOIN topics AS t ON t.id = c.topic_id
    WHERE c.worker_task_id = ? AND c.status = 'ai_processing'
    ORDER BY c.created_at, c.id
  `, batchId);
}

type Source = {
  source_context: string;
  source_focus_start: number;
  source_focus_end: number;
  expression: string;
};

export async function findAttempt(input: CardSubmission) {
  const [row] = await query(`
    SELECT status, source_context, source_focus_start, source_focus_end, expression
    FROM cards WHERE id = ? AND topic_id = ? AND target_language = ? AND worker_task_id = ?
  `, input.card_id, input.topic_id, input.target_language, input.batch_id) as (Source & { status: string })[];
  return row;
}

type Outcome =
  | { card: ReturnType<typeof buildCard>; error: null }
  | { card: null; error: string };

export async function saveResult(input: CardSubmission, { card, error }: Outcome) {
  const now = Date.now();
  // Recheck the attempt at write time so late or duplicate results cannot overwrite a card.
  const [saved] = await query(`
    UPDATE cards SET expression_normalized = ?, expression_difficulty = ?, expression_translation = ?,
      context = ?, focus_start = ?, focus_end = ?, context_translation = ?, last_generation_error = ?,
      status = CASE WHEN ? IS NULL THEN 'ai_completed'
                    WHEN generation_attempts >= ? THEN 'ai_failed' ELSE 'ai_pending' END,
      worker_task_id = CASE WHEN ? IS NULL THEN worker_task_id ELSE NULL END,
      worker_started_at = NULL, updated_at = ?
    WHERE id = ? AND topic_id = ? AND target_language = ? AND worker_task_id = ?
      AND status = 'ai_processing' AND worker_started_at > ?
    RETURNING status
  `, card?.normalized ?? null, card?.level ?? null, card?.translation ?? null,
    card?.context ?? null, card?.start ?? null, card?.end ?? null, card?.contextTranslation ?? null,
    error, error, maxAttempts, error, now, input.card_id, input.topic_id, input.target_language,
    input.batch_id, now - attemptTimeout) as { status: string }[];
  if (saved) return saved.status;
  return (await findAttempt(input))?.status === "ai_completed" ? "already saved" : "stale";
}
