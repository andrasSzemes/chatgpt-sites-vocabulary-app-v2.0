import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import { test } from "node:test";
import { setupWork } from "./helpers/work.mjs";

async function setup(t) {
  const work = await setupWork(t);
  const { db, topic, vite, rpc, finishBackgroundTasks } = work;
  const { checkCardQueue } = await vite.ssrLoadModule("/worker/generation/cards/cards.ts");
  const subscription = { ...work.subscription, name: "cards.requested" };
  const row = id => db.prepare("SELECT * FROM cards WHERE id = ?").get(id);

  function add(age = 60_000) {
    const id = randomUUID();
    const created = Date.now() - age;
    db.prepare(`
      INSERT INTO cards (id, topic_id, target_language, translation_language, expression,
        source_context, source_focus_start, source_focus_end, created_at, updated_at)
      VALUES (?, ?, 'fr', 'hu', 'mange', 'Il mange.', 3, 8, ?, ?)
    `).run(id, topic, created, created);
    return id;
  }

  async function register() {
    const response = await rpc("events/subscribe", subscription);
    assert.ok(response.result?.id);
    await finishBackgroundTasks();
    return response.result.id;
  }

  async function submit(batch, id, fields = {}, owner) {
    const args = {
      batch_id: batch.batch_id, card_id: id, topic_id: topic, target_language: "fr",
      expression_normalized: " manger ", expression_difficulty: "A1", expression_translation: "enni",
      context: "🍎 Elle mange une pomme.", start: 8, end: 13, focus_expression: "mange",
      context_translation: "🍎 Egy almát eszik.", ...fields,
    };
    const response = await rpc("tools/call", { name: "submit_card", arguments: args }, owner);
    await finishBackgroundTasks();
    return response.result.content[0].text;
  }

  return { ...work, add, row, register, submit, checkCardQueue, cardSubscription: subscription };
}

test("only eligible selections are claimed once, with current topic guidance and independent subscriptions", async t => {
  const { add, row, db, rpc, register, subscription, events, checkCardQueue, finishBackgroundTasks } = await setup(t);
  const id = add();
  const young = add(0);
  await checkCardQueue();
  assert.equal(row(id).generation_attempts, 0);
  const reading = await rpc("events/subscribe", subscription);
  await finishBackgroundTasks();
  assert.equal(events.length, 0);
  db.prepare("UPDATE topics SET description = 'In a restaurant'").run();
  assert.notEqual(await register(), reading.result.id);
  await Promise.all([checkCardQueue(), checkCardQueue()]);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].cards, [{
    card_id: id, topic_id: row(id).topic_id, topic_title: "Food", topic_description: "In a restaurant",
    target_language: "fr", translation_language: "hu", expression: "mange",
    source_context: "Il mange.", source_focus_start: 3, source_focus_end: 8,
  }]);
  assert.equal(row(young).generation_attempts, 0);
  assert.equal(row(id).generation_attempts, 1);
  assert.equal(row(id).worker_task_id, events[0].batch_id);
});

test("card completion preserves the source and stores the exact UTF-16 range only once", async t => {
  const { add, row, register, events, submit } = await setup(t);
  const id = add();
  await register();
  const [batch] = events;
  assert.equal(await submit(batch, id, {}, "another"), "No matching Work subscription.");
  for (const wrong of [{ target_language: "de" }, { topic_id: randomUUID() }, { batch_id: randomUUID() }]) {
    assert.equal(await submit(batch, id, wrong), "stale");
  }
  assert.equal(row(id).status, "ai_processing");
  assert.equal(await submit(batch, id), "ai_completed");
  assert.equal(await submit(batch, id, { error: "late" }), "already saved");
  const card = row(id);
  assert.equal(card.expression, "mange");
  assert.equal(card.expression_normalized, "manger");
  assert.equal(card.context.slice(card.focus_start, card.focus_end), "mange");
  assert.equal(card.source_context, "Il mange.");
  assert.equal(card.context_translation, "🍎 Egy almát eszik.");
  assert.equal(card.expression_difficulty, "A1");
  assert.equal(card.last_generation_error, null);
});

test("failed cards retry independently and stop after the third attempt", async t => {
  const { add, row, register, events, submit } = await setup(t);
  const bad = add();
  const good = add();
  await register();
  assert.equal(await submit(events[0], bad, { start: 7 }), "ai_pending");
  assert.equal(events.length, 1);
  assert.equal(await submit(events[0], good), "ai_completed");
  assert.equal(events[1].cards.length, 1);
  assert.equal(await submit(events[0], bad), "stale");
  assert.equal(await submit(events[1], bad, { expression_difficulty: "C3" }), "ai_pending");
  assert.equal(await submit(events[2], bad, { error: "Cannot translate" }), "ai_failed");
  assert.equal(row(bad).last_generation_error, "Cannot translate");
  assert.equal(row(bad).generation_attempts, 3);
  assert.equal(row(good).status, "ai_completed");
  assert.equal(events.length, 3);
});

test("expired batches reject results, then admit one retry and nine first attempts", async t => {
  const { add, row, db, register, submit, events, checkCardQueue } = await setup(t);
  const ids = [add(), add()];
  await register();
  db.prepare("UPDATE cards SET worker_started_at = ?").run(Date.now() - 3_600_000);
  assert.equal(await submit(events[0], ids[0]), "stale");
  for (let i = 0; i < 12; i++) add();
  await Promise.all([checkCardQueue(), checkCardQueue()]);
  assert.equal(events.length, 2);
  assert.equal(events[1].cards.length, 10);
  assert.equal(events[1].cards.filter(card => ids.includes(card.card_id)).length, 1);
  assert.equal(ids.filter(id => row(id).status === "ai_pending").length, 1);
});

test("a corrupted source snapshot cannot become a completed card", async t => {
  const { add, db, register, events, submit, row } = await setup(t);
  const id = add();
  await register();
  db.prepare("UPDATE cards SET source_focus_start = 1").run();
  assert.equal(await submit(events[0], id), "ai_pending");
  assert.equal(row(id).last_generation_error, "Invalid source range");
});

test("the app check starts both queues and a reading in progress never blocks a card", async t => {
  const request = globalThis.fetch;
  const { vite, register, rpc, subscription, topic, add, events, finishBackgroundTasks } = await setup(t);
  const { generationRouter } = await vite.ssrLoadModule("/worker/generation/router.ts");
  const { requestReadings } = await vite.ssrLoadModule("/worker/readings/repository.ts");
  await register();
  await rpc("events/subscribe", subscription);
  await finishBackgroundTasks();
  const id = add();
  await requestReadings(topic, "fr", [{ id: randomUUID(), level: "A1" }]);

  const api = express();
  const tasks = [];
  api.locals.waitUntil = task => tasks.push(task);
  api.use("/api/generation", generationRouter);
  const server = api.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const response = await request(`http://127.0.0.1:${server.address().port}/api/generation/check`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
  });
  assert.equal(response.status, 204);
  await Promise.all(tasks);
  assert.equal(events.length, 2);
  assert.equal(events.find(event => event.cards).cards[0].card_id, id);
  assert.equal(events.find(event => event.readings).readings.length, 1);
});
