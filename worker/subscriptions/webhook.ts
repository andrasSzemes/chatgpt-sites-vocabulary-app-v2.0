import { createHmac } from "node:crypto";
import type { Subscription } from "./repository";

// Keep the receiver list narrow. A user-supplied subdomain or redirect must never get the queue.
const workHosts = new Set([
  "chatgpt.com", "api.openai.com", "chat.openai.com", "api.chatgpt.com",
  "connectors.api.openai.com",
]);
const eventReceiver = /^(?:mcp-events|events|webhooks?|hooks|work)\.(?:chatgpt|openai)\.com$/;

export function callbackUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash ||
      (!workHosts.has(url.hostname) && !eventReceiver.test(url.hostname))) {
    throw new Error("Invalid Work callback");
  }
  return url.href;
}

export function signingKey(secret: string) {
  if (!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(secret)) throw new Error("Invalid signing secret");
  const key = Buffer.from(secret.slice(6), "base64");
  if (key.length < 24 || key.length > 64) throw new Error("Invalid signing key length");
  return key;
}

export async function send(target: Subscription, id: string, body: string) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", signingKey(target.secret))
    .update(id + "." + timestamp + "." + body).digest("base64");

  return fetch(callbackUrl(target.callback), {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": "v1," + signature,
      "X-MCP-Subscription-Id": target.id,
    },
    body,
  });
}
