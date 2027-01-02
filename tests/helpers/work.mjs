import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { setupDatabase } from "./database.mjs";

// Keep Work deliveries isolated from the learner's subscription.
export async function setupWork(t) {
  const { db, vite } = await setupDatabase(t);
  const { handleMcp } = await vite.ssrLoadModule("/worker/generation/mcp.ts");
  const topic = randomUUID();
  db.prepare("INSERT INTO topics (id, title, created_at, updated_at) VALUES (?, 'Food', 1, 1)").run(topic);
  const key = randomBytes(32);
  const events = [];
  const deliveries = [];
  let onDelivery = () => new Response(null, { status: 202 });
  t.mock.method(globalThis, "fetch", async (url, { body, headers, redirect }) => {
    deliveries.push(url);
    assert.equal(new URL(url).hostname, "connectors.api.openai.com");
    assert.equal(redirect, "error");
    const id = headers["webhook-id"];
    const message = id + "." + headers["webhook-timestamp"] + "." + body;
    assert.equal(headers["webhook-signature"], "v1," + createHmac("sha256", key).update(message).digest("base64"));
    const event = JSON.parse(body);
    if (event.type === "verification") return Response.json({ challenge: event.challenge });
    assert.equal(event.eventId, id);
    assert.equal(event.name, event.data.cards ? "cards.requested" : "readings.requested");
    events.push(event.data);
    return onDelivery(event);
  });

  const background = [];
  const finishBackgroundTasks = () => Promise.all(background.splice(0));
  async function rpc(method, params, owner = "learner") {
    const req = { body: { jsonrpc: "2.0", id: 1, method, params }, get: () => owner };
    return handleMcp(req, { set() {}, json: body => body }, task => background.push(task));
  }
  const subscription = {
    name: "readings.requested", arguments: {},
    delivery: { mode: "webhook", url: "https://connectors.api.openai.com/webhook/mcp-events/test", secret: "whsec_" + key.toString("base64") },
  };

  return {
    vite, db, topic, events, deliveries, subscription, rpc, finishBackgroundTasks,
    respondWith: handler => { onDelivery = handler; },
  };
}
