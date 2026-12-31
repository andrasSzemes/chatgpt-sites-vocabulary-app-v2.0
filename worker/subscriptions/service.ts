import { createHash, timingSafeEqual } from "node:crypto";
import { eventName } from "../generation/contract";
import {
  activeSubscription, storeSubscription, type Subscription,
} from "./repository";
import { callbackUrl, send, signingKey } from "./webhook";

const minute = 60_000;
const week = 7 * 24 * 60 * minute;

export async function subscribe(owner: string, url: string, secret: string, ttlMs?: number) {
  const callback = callbackUrl(url);
  signingKey(secret);
  const now = Date.now();
  const id = createHash("sha256").update(JSON.stringify([owner, eventName, callback, {}])).digest("hex");
  const previous = await activeSubscription("readings");
  if (previous && previous.owner !== owner) throw new Error("Already subscribed");

  const expires = now + Math.min(ttlMs ?? week, week);
  const target: Subscription = {
    type: "readings", id, owner, callback, secret, verified_at: now, expires_at: expires,
  };
  if (previous?.id === id && previous.secret === secret && previous.verified_at > now - 60 * minute) {
    target.verified_at = previous.verified_at;
  } else {
    const challenge = crypto.randomUUID();
    const response = await send(target, crypto.randomUUID(), JSON.stringify({ type: "verification", challenge }));
    if (!response.ok) throw new Error("Verification failed");
    const echo = (await response.json() as { challenge?: unknown }).challenge;
    if (typeof echo !== "string" || Buffer.byteLength(echo) !== challenge.length ||
        !timingSafeEqual(Buffer.from(echo), Buffer.from(challenge))) {
      throw new Error("Challenge mismatch");
    }
  }

  const stored = await storeSubscription(target, now);
  if (!stored) throw new Error("Another learner subscribed first");
  return { id, refreshBefore: new Date(expires).toISOString(), cursor: null, truncated: false };
}
