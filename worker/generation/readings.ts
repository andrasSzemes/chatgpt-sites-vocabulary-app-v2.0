import { buildReading } from "./utils/buildReading";
import type { Submission } from "./contract";
import { claimBatch, recoverExpiredReadings, saveResult } from "./repository";
import { deliver } from "./delivery";
import { activeSubscription } from "../subscriptions/repository";

const targetWords: Record<string, string> = {
  A1: "150–220", A2: "220–320", B1: "350–500",
  B2: "450–650", C1: "550–750", C2: "600–800",
};

export async function tryStartNextBatch() {
  const now = Date.now();
  await recoverExpiredReadings(now);

  const subscription = await activeSubscription("readings");
  if (!subscription) return false;

  const batchId = crypto.randomUUID();
  const jobs = await claimBatch(batchId, now);
  if (!jobs.length) return true;

  const readings = jobs.map(job => ({
    ...job,
    translation_language: job.target_language === "hu" ? "en" : "hu",
    target_words: targetWords[job.level],
  }));

  // Even when delivery times out, Work may have received this batch.
  await deliver(subscription, batchId, { batch_id: batchId, readings });
  return true;
}

// The original request is already durable when the queue check runs.
export async function checkReadingQueue() {
  try {
    return await tryStartNextBatch();
  } catch {
    console.error("Could not dispatch the reading batch.");
    return false;
  }
}

export async function saveReading(input: Submission) {
  let reading;
  try {
    reading = buildReading(input);
  } catch (reason) {
    const error = reason instanceof Error ? reason.message : "Invalid reading";
    return saveResult(input, { reading: null, error });
  }
  return saveResult(input, { reading, error: null });
}
