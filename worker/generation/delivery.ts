import { removeGoneSubscription, type Subscription } from "../subscriptions/repository";
import { send } from "../subscriptions/webhook";
import { events } from "./events";

export async function deliver(target: Subscription, batchId: string, data: object) {
  const body = JSON.stringify({
    eventId: batchId, name: events[target.type].name, timestamp: new Date().toISOString(), cursor: null, data,
  });

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 250 * 2 ** attempt));
    let response;
    try {
      response = await send(target, batchId, body);
    } catch {
      // Work may have received the event. Reuse its ID for every delivery attempt.
      continue;
    }
    await response.body?.cancel();
    if (response.ok) return;
    if (response.status === 410) await removeGoneSubscription(target);
    if (response.status < 500 && response.status !== 429) break;
  }
  throw new Error("Work did not acknowledge the batch");
}
