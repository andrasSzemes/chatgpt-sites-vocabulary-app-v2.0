import { activeSubscription } from "../../subscriptions/repository";
import { deliver } from "../delivery";
import { recoverExpired } from "../queue";
import type { CardSubmission } from "./contract";
import { claimBatch, findAttempt, saveResult } from "./repository";
import { buildCard } from "./utils/buildCard";

export async function checkCardQueue() {
  try {
    const now = Date.now();
    await recoverExpired("cards", now);
    const subscription = await activeSubscription("cards");
    if (!subscription) return;

    const batchId = crypto.randomUUID();
    const cards = await claimBatch(batchId, now);
    if (cards.length) await deliver(subscription, batchId, { batch_id: batchId, cards });
  } catch {
    // Delivery might have succeeded. Leave the batch active until a result or timeout.
    console.error("Could not dispatch the card batch.");
  }
}

export async function saveCard(input: CardSubmission) {
  const source = await findAttempt(input);
  if (source?.status === "ai_completed") return "already saved";
  if (source?.status !== "ai_processing") return "stale";

  let card;
  try {
    const { source_context: text, source_focus_start: start, source_focus_end: end } = source;
    if (!text || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start < 0 || end <= start || end > text.length || text.slice(start, end) !== source.expression) {
      throw new Error("Invalid source range");
    }
    card = buildCard(input);
  } catch (reason) {
    const error = reason instanceof Error ? reason.message : "Invalid card";
    return saveResult(input, { card: null, error });
  }
  return saveResult(input, { card, error: null });
}
