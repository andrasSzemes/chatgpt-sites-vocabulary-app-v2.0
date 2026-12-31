import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { resolve } from "node:path";
import express from "express";
import { createServer } from "vite";

const migrations = readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()
  .map(name => ({ name, sql: readFileSync("drizzle/" + name, "utf8") }));

test("the Work migration preserves every field of an existing reading subscription", t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const previous = ["readings", randomUUID(), "learner", "https://example.org/hook", "test-secret", 123, 456];
  for (const file of migrations) {
    if (file.name === "0004_work_subscriptions.sql") {
      db.prepare(`
        INSERT INTO reading_subscription (slot, id, owner, callback, secret, verified_at, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(...previous);
    }
    db.exec(file.sql);
  }
  const row = db.prepare(`
    SELECT type, id, owner, callback, secret, verified_at, expires_at FROM work_subscriptions
  `).get();
  assert.deepEqual(Object.values(row), previous);
  assert.throws(() => db.prepare("UPDATE work_subscriptions SET type = 'other'").run(), /CHECK constraint/);
});

// Keep both SQLite and the Work receiver isolated from the learner's data.
async function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  for (const file of migrations) db.exec(file.sql);

  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, ws: false },
    resolve: { alias: { "#database": resolve("worker/database.ts") } },
    plugins: [{
      name: "test-database",
      enforce: "pre",
      load: id => id === resolve("worker/database.ts") ? "export const query = globalThis.testQuery" : null,
    }],
  });
  t.after(() => vite.close());
  globalThis.testQuery = async (sql, ...args) => db.prepare(sql).all(...args);
  t.after(() => { delete globalThis.testQuery; });

  const { handleMcp } = await vite.ssrLoadModule("/worker/generation/mcp.ts");
  const { tryStartNextBatch } = await vite.ssrLoadModule("/worker/generation/readings.ts");
  const { requestReadings, getLibrary } = await vite.ssrLoadModule("/worker/readings/repository.ts");
  const topic = randomUUID();
  db.prepare("INSERT INTO topics (id, title, created_at, updated_at) VALUES (?, 'Food', 1, 1)").run(topic);
  const rows = () => db.prepare("SELECT * FROM readings").all();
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

  const submit = async (batch, item, extra = {}, owner) => {
    const args = {
      batch_id: batch.batch_id, reading_id: item.id, topic_id: item.topic_id,
      title: "Test", paragraphs: [
        [{ sentence: "Léa sourit. 🍎", translation: "Léa mosolyog." },
          { sentence: "Elle arrive.", translation: "Megérkezik." }],
        [{ sentence: "Elle arrive.", translation: "Megérkezik." }],
      ],
      ...extra,
    };
    return (await rpc("tools/call", { name: "submit_reading", arguments: args }, owner)).result;
  };

  async function register() {
    const reply = await rpc("events/subscribe", subscription);
    assert.ok(reply.result?.id);
    return reply.result;
  }

  return {
    vite, db, topic, rows, requestReadings, getLibrary, tryStartNextBatch, events, deliveries,
    subscription, rpc, register, submit, finishBackgroundTasks,
    respondWith: handler => { onDelivery = handler; },
  };
}

test("MCP checks identity only for subscription changes and tool calls", async t => {
  const { rpc } = await setup(t);
  for (const method of ["server/discover", "initialize", "ping", "tools/list", "events/list"]) {
    const response = await rpc(method, {}, null);
    assert.ok(response.result, method);
  }
  for (const method of ["events/subscribe", "events/unsubscribe", "tools/call"]) {
    const response = await rpc(method, { owner: "learner" }, null);
    assert.equal(response.error.code, -32001, method);
  }
  for (const owner of [null, "learner"]) {
    const response = await rpc("unknown/method", {}, owner);
    assert.equal(response.error.code, -32601);
  }
});

test("discovery and callback validation keep webhook credentials private", async t => {
  const { rpc, subscription, deliveries, events } = await setup(t);
  assert.ok((await rpc("server/discover", {})).result.capabilities.events);
  assert.equal((await rpc("events/list", {})).result.events[0].name, subscription.name);
  const { tools } = (await rpc("tools/list", {})).result;
  assert.deepEqual(tools.map(tool => tool.name), ["submit_reading"]);
  for (const url of [
    "not a url",
    "http://chatgpt.com/test",
    "https://chatgpt.com:444/test",
    "https://learner@chatgpt.com/test",
    "https://chatgpt.com/test#private",
    "https://connectors.api.openai.com.example.org/private",
    "https://other.api.openai.com/private",
    "https://connectors.api.openai.com@localhost/private",
    "http://connectors.api.openai.com/private",
    "https://connectors.api.openai.com:8443/private",
    "https://hooks.chatgpt.com.example.org/test",
    "https://example.org/callback?token=private",
    "https://eu1.work.example.org/private/receiver?secret=private",
    "https://receiver.eu.chatgpt.com/private",
    "https://localhost/private",
    "https://[::1]/private",
    "https://unlisted.openai.com/test?token=private",
    "https://127.0.0.1/test",
  ]) {
    const response = await rpc("events/subscribe", {
      ...subscription, delivery: { ...subscription.delivery, url },
    });
    assert.ok(response.error);
    assert.ok(!JSON.stringify(response).includes("private"));
  }
  const invalid = await rpc("events/subscribe", {
    ...subscription, delivery: { ...subscription.delivery, secret: "invalid" },
  });
  assert.equal(invalid.error.code, -32015);
  assert.equal(events.length, 0);
  assert.equal(deliveries.length, 0);
});

test("reading and card subscriptions stay separate even with the same callback", async t => {
  const { vite, register, rpc, subscription, tryStartNextBatch, finishBackgroundTasks } = await setup(t);
  const {
    activeSubscription, activeSubscriber, storeSubscription, removeGoneSubscription,
  } = await vite.ssrLoadModule("/worker/subscriptions/repository.ts");
  const now = Date.now();
  const cards = {
    type: "cards", id: randomUUID(), owner: "learner", callback: subscription.delivery.url,
    secret: subscription.delivery.secret, verified_at: now, expires_at: now + 60_000,
  };
  assert.ok(await storeSubscription(cards, now));
  assert.equal(await activeSubscriber("readings"), undefined);
  assert.equal(await tryStartNextBatch(), false);

  const registered = await register();
  await finishBackgroundTasks();
  assert.equal((await activeSubscription("readings")).id, registered.id);
  assert.equal((await activeSubscription("cards")).id, cards.id);
  assert.equal(await storeSubscription({ ...cards, owner: "another" }, now), false);

  await rpc("events/unsubscribe", subscription);
  assert.equal(await activeSubscription("readings"), undefined);
  assert.equal((await activeSubscription("cards")).id, cards.id);

  await register();
  await finishBackgroundTasks();
  await removeGoneSubscription(cards);
  assert.equal(await activeSubscription("cards"), undefined);
  assert.equal((await activeSubscription("readings")).id, registered.id);
});

test("delivery retries the same event when Work cannot acknowledge it", async t => {
  const { topic, requestReadings, register, finishBackgroundTasks, respondWith } = await setup(t);
  await requestReadings(topic, "fr", [{ id: randomUUID(), level: "A1" }]);

  const attempts = [];
  respondWith(event => {
    attempts.push(event);
    return new Response(null, { status: attempts.length === 1 ? 503 : 202 });
  });
  await register();
  await finishBackgroundTasks();

  assert.equal(attempts.length, 2);
  assert.equal(attempts[0].eventId, attempts[0].data.batch_id);
  assert.deepEqual(attempts[1], attempts[0]);
});

test("registration replies before delivery and a late 410 preserves the renewal", { timeout: 5000 }, async t => {
  const {
    vite, rpc, subscription, register, events, finishBackgroundTasks, respondWith, topic, requestReadings,
  } = await setup(t);
  await requestReadings(topic, "fr", [{ id: randomUUID(), level: "A1" }]);
  const delivery = Promise.withResolvers();
  respondWith(() => delivery.promise);
  const registered = await register();
  delivery.resolve(new Response(null, { status: 202 }));
  await finishBackgroundTasks();
  assert.equal((await register()).id, registered.id);
  await finishBackgroundTasks();
  assert.equal(events.length, 1);

  const oldDelivery = Promise.withResolvers();
  respondWith(() => oldDelivery.promise);
  const { deliver } = await vite.ssrLoadModule("/worker/generation/delivery.ts");
  const { activeSubscription } = await vite.ssrLoadModule("/worker/subscriptions/repository.ts");
  const previous = await activeSubscription("readings");
  const previousId = randomUUID();
  const pending = deliver(previous, previousId, { batch_id: previousId, readings: [] });
  const renewal = await rpc("events/subscribe", { ...subscription, ttlMs: 60_000 });
  assert.equal(renewal.result.id, registered.id);
  await finishBackgroundTasks();
  oldDelivery.resolve(new Response(null, { status: 410 }));
  await assert.rejects(pending);
  assert.equal((await activeSubscription("readings")).id, registered.id);

  await rpc("events/unsubscribe", subscription, "stranger");
  assert.equal((await activeSubscription("readings")).id, registered.id);
  await rpc("events/unsubscribe", subscription);
  assert.equal(await activeSubscription("readings"), undefined);
});

test("the API confirms a durable request before Work responds and replays it once", { timeout: 5000 }, async t => {
  const request = globalThis.fetch;
  const { vite, register, rows, events, finishBackgroundTasks, respondWith, topic } = await setup(t);
  await register();
  await finishBackgroundTasks();

  const { readingsRouter } = await vite.ssrLoadModule("/worker/readings/router.ts");
  const api = express();
  const tasks = [];
  api.locals.waitUntil = task => tasks.push(task);
  api.use("/api/topics/:id/readings", readingsRouter);
  const server = api.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));

  const delivery = Promise.withResolvers();
  respondWith(() => delivery.promise);
  const url = `http://127.0.0.1:${server.address().port}/api/topics/${topic}/readings?language=fr`;
  const id = randomUUID();
  const post = level => request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ readings: [{ id, level }] }),
  });

  assert.equal((await post("A2")).status, 201);
  assert.equal(rows().length, 1);
  assert.equal((await post("A2")).status, 200);
  assert.equal((await post("B1")).status, 409);
  assert.equal(tasks.length, 1);
  delivery.resolve(new Response(null, { status: 202 }));
  await Promise.all(tasks);
  assert.equal(events.length, 1);
  assert.equal(events[0].readings[0].id, id);
  assert.equal(rows()[0].generation_attempts, 1);
});

test("concurrent results save a reading once and preserve UTF-16 offsets", async t => {
  const { topic, requestReadings, register, events, rows, finishBackgroundTasks, submit, getLibrary } = await setup(t);
  await requestReadings(topic, "fr", [{ id: randomUUID(), level: "B1" }]);
  await register();
  await finishBackgroundTasks();
  const first = events[0];
  const [one] = first.readings;
  assert.ok((await submit(first, one, {}, "another")).isError);
  assert.ok((await submit(first, one, { topic_id: randomUUID() })).isError);
  assert.ok((await submit(first, one, { batch_id: randomUUID() })).isError);
  const results = await Promise.all([submit(first, one), submit(first, one)]);
  assert.deepEqual(results.map(result => result.content[0].text).sort(), ["ai_completed", "already saved"]);
  assert.ok(results.every(result => !result.isError));
  await finishBackgroundTasks();
  const duplicate = await submit(first, one, { title: "Overwritten" });
  assert.equal(duplicate.content[0].text, "already saved");
  await finishBackgroundTasks();
  const row = rows().find(r => r.id === one.id);
  assert.equal(row.title, "Test");
  const translations = JSON.parse(row.translations);
  assert.deepEqual(translations.map(s => row.text.slice(s.start, s.end)),
    ["Léa sourit. 🍎", "Elle arrive.", "Elle arrive."]);
  assert.ok(translations[1].start < translations[2].start);
  assert.equal((await getLibrary(topic, one.target_language)).readings.length, 1);
  assert.equal(events.length, 1);
});

test("the queue limits batches and retries and rejects results from past attempts", { timeout: 5000 }, async t => {
  const {
    db, topic, rows, requestReadings, tryStartNextBatch, register, events, submit, finishBackgroundTasks, respondWith,
  } = await setup(t);
  const records = Array.from({ length: 12 }, () => ({ id: randomUUID(), level: "B1" }));
  await requestReadings(topic, "fr", records.slice(0, 11));
  await requestReadings(topic, "hu", records.slice(11));
  assert.equal(await tryStartNextBatch(), false);
  assert.ok(rows().every(row => row.generation_attempts === 0));

  await register();
  await finishBackgroundTasks();
  await Promise.all([tryStartNextBatch(), tryStartNextBatch()]);
  assert.equal(events.length, 1);
  const first = events[0];
  assert.equal(first.readings.length, 10);
  assert.ok(first.readings.every(item => item.translation_language === (item.target_language === "hu" ? "en" : "hu")));
  const [, ...rest] = first.readings;
  const secondDelivery = Promise.withResolvers();
  respondWith(() => secondDelivery.promise);
  await submit(first, first.readings[0]);
  // The last result must be acknowledged even if Work has not accepted the next batch yet.
  for (const item of rest) {
    const reply = await submit(first, item, { paragraphs: [[]] });
    assert.equal(reply.content[0].text, "ai_pending");
  }
  secondDelivery.resolve(new Response(null, { status: 202 }));
  await finishBackgroundTasks();
  assert.equal(events.length, 2);
  assert.equal(events[1].readings.length, 3);
  assert.equal(events[1].readings.filter(item => rest.some(old => old.id === item.id)).length, 1);
  assert.equal(events.flatMap(event => event.readings).find(item => item.target_language === "hu").translation_language, "en");
  for (const item of events[1].readings) await submit(events[1], item);
  await finishBackgroundTasks();
  const third = events[2];
  assert.equal(third.readings.length, 1);
  const late = third.readings[0];
  db.prepare("UPDATE readings SET worker_started_at = ? WHERE id = ?").run(Date.now() - 3600001, late.id);
  assert.ok((await submit(third, late)).isError);
  await Promise.all([tryStartNextBatch(), tryStartNextBatch()]);
  assert.equal(events.length, 4);
  assert.equal(events[3].readings[0].id, late.id);
  assert.notEqual(events[3].batch_id, third.batch_id);
  assert.ok((await submit(third, late)).isError);
  assert.equal(rows().find(row => row.id === late.id).status, "ai_processing");
  await submit(events[3], late, { error: "Generation failed" });
  await finishBackgroundTasks();
  const failed = rows().find(item => item.id === late.id);
  assert.equal(failed.status, "ai_failed");
  assert.equal(failed.generation_attempts, 3);
});
