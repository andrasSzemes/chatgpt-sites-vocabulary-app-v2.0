import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { setupDatabase } from "./helpers/database.mjs";

const example = "🍎 Je vais au marché ce matin.";
const word = "marché";
const start = example.indexOf(word);
const end = start + word.length;

async function cardList(t) {
  const { db, vite } = await setupDatabase(t);
  const { cardsRouter } = await vite.ssrLoadModule("/worker/cards/router.ts");
  const api = express();
  api.use("/api/cards", cardsRouter);
  const server = api.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));

  const topic = randomUUID();
  db.prepare("INSERT INTO topics (id, title, created_at, updated_at) VALUES (?, 'Market', 1, 1)").run(topic);
  const url = `http://127.0.0.1:${server.address().port}/api/cards`;
  function add() {
    const id = randomUUID();
    db.prepare(`
      INSERT INTO cards (
        id, topic_id, target_language, translation_language, status, expression, source_context,
        source_focus_start, source_focus_end, expression_normalized, expression_difficulty,
        context, focus_start, focus_end, expression_translation, context_translation,
        generation_attempts, created_at, updated_at
      ) VALUES (?, ?, 'fr', 'hu', 'ai_completed', 'marchés', 'Les marchés', 4, 11,
        'marché', 'A2', ?, ?, ?, 'piac', 'Ma reggel a piacra megyek.', 2, 1, 1)
    `).run(id, topic, example, start, end);
    return id;
  }

  return {
    add, db, topic,
    get: id => db.prepare("SELECT * FROM cards WHERE id = ?").get(id),
    list: async () => (await fetch(url + "?topic_id=" + topic + "&language=fr")).json(),
    action: (id, action) => fetch(url + "/" + id + "/" + action, { method: "POST" }),
    remove: id => fetch(url + "/completed/" + id, { method: "DELETE" }),
    undoWithoutSource: id => fetch(url + "/" + id, { method: "DELETE" }),
    undo: (id, parent) => fetch(url + "/" + id + "?source_card_id=" + parent, { method: "DELETE" }),
    select: (id, card_id, expression = word) => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ card_id, source: { type: "card", id, expression, start, end } }),
    }),
  };
}

test("retrying a selection preserves its source snapshot and original correction period", async t => {
  const { add, get, topic, list, select, undo } = await cardList(t);
  const parent = add();
  const id = randomUUID();
  assert.equal((await select(parent, id, "forged")).status, 422);
  const mark = await (await select(parent, id)).json();
  assert.equal(mark.card_id, id);
  assert.deepEqual(await (await select(parent, id)).json(), mark);
  const child = get(id);
  assert.equal(child.topic_id, topic);
  assert.equal(child.target_language, "fr");
  assert.equal(child.translation_language, "hu");
  assert.equal(child.source_context, example);
  assert.equal(child.source_focus_start, start);
  assert.equal(child.source_focus_end, end);
  assert.equal(child.status, "ai_pending");
  assert.deepEqual((await list()).cards.map(card => card.id), [parent]);

  assert.equal((await undo(id, parent)).status, 204);
  assert.equal(get(id), undefined);
  assert.equal(get(parent).status, "ai_completed");
});

test("accepting the parent keeps the new card and completed-only actions cannot modify it", async t => {
  const { add, get, select, action, remove, list } = await cardList(t);
  const parent = add();
  const id = randomUUID();
  assert.equal((await select(parent, id)).status, 200);
  assert.equal((await action(parent, "approve")).status, 204);
  assert.equal(get(parent).status, "anki_ready");
  assert.deepEqual((await list()).cards, []);
  assert.equal((await remove(parent)).status, 409);
  assert.equal((await action(id, "approve")).status, 409);
  assert.equal((await action(id, "regenerate")).status, 409);
  assert.equal((await remove(id)).status, 409);
  assert.equal(get(id).source_context, example);
});

test("after 60 seconds the server keeps the new card", async t => {
  const { add, db, get, select, undo } = await cardList(t);
  const parent = add();
  const id = randomUUID();
  assert.equal((await select(parent, id)).status, 200);
  db.prepare("UPDATE cards SET created_at = ? WHERE id = ?").run(Date.now() - 60_000, id);
  assert.equal((await undo(id, parent)).status, 409);
  assert.equal(get(id).status, "ai_pending");
});

test("regeneration preserves the original source and deleting a duplicate only affects its own row", async t => {
  const { add, get, action, remove, list } = await cardList(t);
  const first = add();
  const second = add();
  assert.equal((await list()).cards.length, 2);
  assert.equal((await action(first, "regenerate")).status, 204);
  const saved = get(first);
  assert.equal(saved.expression, "marchés");
  assert.equal(saved.source_context, "Les marchés");
  assert.equal(saved.created_at, 1);
  assert.equal(saved.status, "ai_pending");
  assert.equal(saved.generation_attempts, 0);
  assert.equal(saved.context, null);
  assert.equal(saved.expression_normalized, null);
  assert.equal(saved.expression_translation, null);
  assert.deepEqual((await list()).cards.map(card => card.id), [second]);
  assert.equal((await remove(second)).status, 204);
  assert.equal(get(second), undefined);
  assert.equal(get(first).status, "ai_pending");
});

test("an example cannot withdraw a card that belongs to a reading highlight", async t => {
  const { add, db, topic, get, remove, undo } = await cardList(t);
  const parent = add();
  const id = randomUUID();
  const reading = randomUUID();
  const now = Date.now();
  const marks = JSON.stringify([{ card_id: id, start, end, expression: word, created_at: now }]);
  db.prepare(`
    INSERT INTO readings (
      id, topic_id, target_language, difficulty_level, title, text, translations,
      highlights, status, created_at, updated_at
    ) VALUES (?, ?, 'fr', 'A2', 'Market', ?, '[]', ?, 'ai_completed', ?, ?)
  `).run(reading, topic, example, marks, now, now);
  db.prepare(`
    INSERT INTO cards (
      id, expression, source_context, source_focus_start, source_focus_end, topic_id,
      target_language, translation_language, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'fr', 'hu', ?, ?)
  `).run(id, word, example, start, end, topic, now, now);

  assert.equal((await undo(id, parent)).status, 409);
  assert.equal(get(id).status, "ai_pending");
  db.prepare("UPDATE cards SET status = 'ai_completed' WHERE id = ?").run(id);
  assert.equal((await remove(id)).status, 204);
  assert.equal(db.prepare("SELECT highlights FROM readings WHERE id = ?").get(reading).highlights, marks);
});

test("an undo request without a source cannot permanently delete a completed card", async t => {
  const { add, get, undoWithoutSource } = await cardList(t);
  const completed = add();
  assert.equal((await undoWithoutSource(completed)).status, 400);
  assert.equal(get(completed).status, "ai_completed");
});

test("a stale card action cannot overwrite an approval or a request to regenerate", async t => {
  const { add, get, action, remove } = await cardList(t);
  const approved = add();
  const pending = add();

  assert.equal((await action(approved, "approve")).status, 204);
  assert.equal((await action(approved, "regenerate")).status, 409);
  assert.equal((await remove(approved)).status, 409);
  assert.equal(get(approved).status, "anki_ready");

  assert.equal((await action(pending, "regenerate")).status, 204);
  assert.equal((await action(pending, "approve")).status, 409);
  assert.equal((await remove(pending)).status, 409);
  assert.equal(get(pending).status, "ai_pending");
});

test("an expression selected in an example survives permanent deletion of the original card", async t => {
  const { add, get, select, remove } = await cardList(t);
  const original = add();
  const child = randomUUID();
  assert.equal((await select(original, child)).status, 200);
  assert.equal((await remove(original)).status, 204);
  assert.equal(get(original), undefined);
  assert.equal(get(child).source_context, example);
  assert.equal(get(child).status, "ai_pending");
});
