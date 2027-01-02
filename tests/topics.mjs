import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import express from "express";
import { insertTopic, migrations, setupDatabase } from "./helpers/database.mjs";

async function topicApi(t) {
  const { db, vite } = await setupDatabase(t);
  const { topicsRouter } = await vite.ssrLoadModule("/worker/topics/router.ts");
  const { cardsRouter } = await vite.ssrLoadModule("/worker/cards/router.ts");
  const api = express();
  api.use("/api/topics", topicsRouter);
  api.use("/api/cards", cardsRouter);
  const server = api.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));

  const url = `http://127.0.0.1:${server.address().port}/api/topics`;
  return {
    db, url,
    cards: topic => fetch(`http://127.0.0.1:${server.address().port}/api/cards?topic_id=${topic}`),
    list: async (language = "fr") => (await fetch(url + "?language=" + language)).json(),
    discard: id => fetch(url + "/" + id, { method: "DELETE" }),
  };
}

test("the topic list starts empty and stays empty after the last discard", async t => {
  const { db, list, discard } = await topicApi(t);
  assert.deepEqual(await list(), []);

  const id = insertTopic(db);
  assert.deepEqual((await list()).map(topic => topic.id), [id]);
  assert.equal((await discard(id)).status, 204);
  assert.deepEqual(await list(), []);
  assert.deepEqual(await list(), []);
});

test("discard selects one topic by ID when two have the same title", async t => {
  const { db, discard, list } = await topicApi(t);
  const topic = insertTopic(db);
  const other = insertTopic(db);
  assert.equal((await list()).length, 2);
  assert.equal((await discard(topic)).status, 204);
  assert.equal((await discard(topic)).status, 404);
  assert.deepEqual((await list()).map(item => item.id), [other]);
});

function addPastReading(db, topic, language, status = "discarded") {
  const id = randomUUID();
  db.prepare(`
    INSERT INTO readings (id, topic_id, target_language, difficulty_level, title, text, translations,
                          status, created_at, updated_at)
    VALUES (?, ?, ?, 'B1', 'Test', 'Test.', '[]', ?, 1, 1)
  `).run(id, topic, language, status);
  return id;
}

test("the app can discard a topic with finished and discarded readings in its language", async t => {
  const { db, list, discard } = await topicApi(t);
  const topic = insertTopic(db);
  const other = insertTopic(db, "Other");
  addPastReading(db, topic, "fr", "finished");
  addPastReading(db, topic, "fr");
  const retained = addPastReading(db, other, "fr");
  const topics = await list();
  const selected = topics.find(row => row.id === topic);
  assert.equal(selected.readingCounts.finished, 1);
  assert.equal(selected.discardBlocker, null);
  assert.equal(topics.find(row => row.id === other).discardBlocker, null);
  assert.equal((await discard(topic)).status, 204);
  assert.deepEqual(db.prepare("SELECT id FROM topics").all().map(row => row.id), [other]);
  assert.deepEqual(db.prepare("SELECT id FROM readings").all().map(row => row.id), [retained]);
});

test("a failed topic delete rolls back the removal of its readings", async t => {
  const { db, vite } = await setupDatabase(t);
  const topic = insertTopic(db);
  const { discardTopic } = await vite.ssrLoadModule("/worker/topics/repository.ts");
  const id = addPastReading(db, topic, "fr", "finished");
  db.exec(`
    CREATE TRIGGER prevent_delete BEFORE DELETE ON topics
    BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END;
  `);
  await assert.rejects(discardTopic(topic), /Simulated failure/);
  assert.ok(db.prepare("SELECT 1 FROM topics WHERE id = ?").get(topic));
  assert.ok(db.prepare("SELECT 1 FROM readings WHERE id = ?").get(id));
});

test("unfinished readings and linked cards block deletion of their topic", async t => {
  const { db, list, discard } = await topicApi(t);
  const topic = insertTopic(db);
  const retained = addPastReading(db, topic, "fr", "finished");

  const assertBlocked = async blocker => {
    const [row] = await list();
    assert.equal(row.discardBlocker, blocker);
    assert.equal((await discard(topic)).status, 409);
    assert.ok(db.prepare("SELECT 1 FROM readings WHERE id = ?").get(retained));
    assert.ok(db.prepare("SELECT 1 FROM topics WHERE id = ?").get(topic));
  };

  assert.equal((await list())[0].discardBlocker, null);
  const id = randomUUID();
  db.prepare(`
    INSERT INTO readings (id, topic_id, target_language, difficulty_level, created_at, updated_at)
    VALUES (?, ?, 'fr', 'A2', 1, 1)
  `).run(id, topic);
  await assertBlocked("reading");
  db.prepare(`
    UPDATE readings SET title = 'Test', text = 'Test.', translations = '[]' WHERE id = ?
  `).run(id);
  for (const status of ["ai_processing", "ai_completed", "ai_failed"]) {
    db.prepare("UPDATE readings SET status = ? WHERE id = ?").run(status, id);
    await assertBlocked("reading");
    assert.equal(db.prepare("SELECT status FROM readings WHERE id = ?").get(id).status, status);
  }

  db.prepare("DELETE FROM readings WHERE id = ?").run(id);
  db.prepare(`
    INSERT INTO cards (id, topic_id, expression, target_language, translation_language, created_at, updated_at)
    VALUES (?, ?, 'maison', 'fr', 'hu', 1, 1)
  `).run(randomUUID(), topic);
  await assertBlocked("card");
  assert.ok(db.prepare("SELECT 1 FROM cards WHERE topic_id = ?").get(topic));
});

test("the activity switch counts cards and readings independently for each language and topic", async t => {
  const { db, list, cards } = await topicApi(t);
  const topic = insertTopic(db, "Market");
  const other = insertTopic(db, "School");
  const empty = insertTopic(db, "Travel");
  addPastReading(db, topic, "fr", "finished");
  addPastReading(db, topic, "fr", "ai_completed");
  const german = insertTopic(db, "Market", "de");
  addPastReading(db, german, "de", "ai_completed");

  const insert = db.prepare(`
    INSERT INTO cards (id, topic_id, target_language, translation_language, expression, expression_normalized,
      expression_difficulty, context, focus_start, focus_end, expression_translation, context_translation,
      status, created_at, updated_at)
    VALUES (?, ?, ?, 'hu', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  function card(status, level = "B1", language = "fr", topicId = topic, created = 1) {
    const id = randomUUID();
    insert.run(id, topicId, language, "maisons", "maison", level, "Les maisons.", 4, 11,
      "ház", "A házak.", status, created);
    return id;
  }

  card("ai_pending", null);
  card("ai_processing", null);
  card("anki_ready");
  card("anki_saved");
  card("ai_failed", null);
  card("discarded");
  card("ai_completed", "B2", "de", german);
  card("ai_completed", "A1", "fr", other);
  const last = card("ai_completed", "B2", "fr", topic, 3);
  const first = card("ai_completed");
  const second = card("ai_completed");

  const rows = await list();
  assert.ok(rows.every(row => row.id !== german));
  const [germanRow] = await list("de");
  assert.equal(germanRow.id, german);
  assert.equal(germanRow.cardCounts.available, 1);
  assert.equal(germanRow.readingCounts.available, 1);
  const food = rows.find(row => row.id === topic);
  assert.deepEqual(food.readingCounts, { finished: 1, preparing: 0, available: 1 });
  assert.deepEqual(food.cardCounts, { finished: 2, preparing: 2, available: 3 });
  assert.equal(rows.find(row => row.id === other).cardCounts.available, 1);
  const blank = rows.find(row => row.id === empty);
  assert.deepEqual(blank.readingCounts, { finished: 0, preparing: 0, available: 0 });
  assert.deepEqual(blank.cardCounts, { finished: 0, preparing: 0, available: 0 });

  const result = await (await cards(topic)).json();
  assert.deepEqual(result.topic, { title: "Market", target_language: "fr" });
  assert.deepEqual(result.cards.map(item => item.id), [...[first, second].sort(), last]);
  assert.deepEqual(result.cards.map(item => item.level), ["B1", "B1", "B2"]);
  assert.equal(result.cards.length, food.cardCounts.available);
  assert.equal(result.cards[0].expression, "maison");
  assert.deepEqual((await (await cards(empty)).json()).cards, []);
  assert.equal((await cards(randomUUID())).status, 404);
});

test("topics belong to the language selected at creation, including empty topics", async t => {
  const { url, list, discard } = await topicApi(t);
  const headers = { "Content-Type": "application/json" };
  const create = language => fetch(url, {
    method: "POST", headers, body: JSON.stringify({ title: "Work", language }),
  });

  for (const language of [undefined, "xx", "FR"]) {
    assert.equal((await create(language)).status, 400);
  }
  assert.equal((await fetch(url + "?language=xx")).status, 400);
  assert.equal((await create("fr")).status, 201);
  assert.deepEqual(await list("de"), []);
  assert.equal((await create("de")).status, 201);
  const [french] = await list();
  const [german] = await list("de");
  assert.notEqual(french.id, german.id);

  const update = await fetch(url + "/" + french.id, {
    method: "PUT", headers, body: JSON.stringify({ title: "Career", language: "de" }),
  });
  assert.equal(update.status, 200);
  assert.equal((await list())[0].title, "Career");
  assert.deepEqual(await list("de"), [german]);
  assert.equal((await discard(french.id)).status, 204);
  assert.deepEqual(await list(), []);
  assert.deepEqual(await list("de"), [german]);
});

test("a linked card in the German topic does not block deleting its French namesake", async t => {
  const { db, list, discard } = await topicApi(t);
  const french = insertTopic(db, "Work", "fr");
  const german = insertTopic(db, "Work", "de");
  addPastReading(db, french, "fr", "finished");
  const retained = addPastReading(db, german, "de");
  db.prepare(`
    INSERT INTO cards (id, topic_id, expression, target_language, translation_language, created_at, updated_at)
    VALUES (?, ?, 'Beruf', 'de', 'hu', 1, 1)
  `).run(randomUUID(), german);

  assert.equal((await list())[0].discardBlocker, null);
  assert.equal((await list("de"))[0].discardBlocker, "card");
  assert.equal((await discard(french)).status, 204);
  assert.equal((await discard(german)).status, 409);
  assert.ok(db.prepare("SELECT 1 FROM readings WHERE id = ?").get(retained));
});

test("local upgrades keep IDs and split shared content by target language", t => {
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  t.after(() => db.close());
  const split = migrations.findIndex(file => file.name === "0007_topic_languages.sql");
  assert.ok(split > 0);
  for (const file of migrations.slice(0, split)) db.exec(file.sql);

  const shared = randomUUID();
  const single = randomUUID();
  const empty = randomUUID();
  const insert = db.prepare("INSERT INTO topics (id, title, description, created_at, updated_at) VALUES (?, ?, 'Guide', 2, 3)");
  insert.run(shared, "Food");
  insert.run(single, "Travel");
  insert.run(empty, "Work");
  const reading = addPastReading(db, shared, "fr", "finished");
  const card = db.prepare(`
    INSERT INTO cards (id, topic_id, expression, target_language, translation_language, created_at, updated_at)
    VALUES (?, ?, 'Test', ?, 'hu', 1, 1)
  `);
  card.run(randomUUID(), shared, "fr");
  card.run(randomUUID(), shared, "de");
  card.run(randomUUID(), single, "it");

  db.exec("BEGIN");
  db.exec(migrations[split].sql);
  db.exec(readFileSync("db/splitLegacyTopics.sql", "utf8"));
  db.exec("COMMIT");
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM readings").get().n, 1);
  const topics = db.prepare("SELECT id, target_language FROM topics").all();
  const byId = new Map(topics.map(topic => [topic.id, topic.target_language]));
  assert.equal(byId.get(single), "it");
  assert.equal(byId.get(empty), "fr");
  assert.equal(byId.size, 4);
  const french = db.prepare("SELECT topic_id FROM readings WHERE id = ?").get(reading).topic_id;
  assert.equal(byId.get(french), "fr");
  const cards = db.prepare("SELECT topic_id, target_language FROM cards").all();
  assert.equal(cards.length, 3);
  for (const row of cards) assert.equal(byId.get(row.topic_id), row.target_language);
  assert.equal(cards.find(row => row.target_language === "fr").topic_id, french);
  const copies = db.prepare(`
    SELECT id FROM topics
    WHERE title = 'Food' AND description = 'Guide' AND created_at = 2 AND updated_at = 3
  `).all();
  assert.equal(copies.length, 2);
});

test("the hosted upgrade keeps French topics, readings and cards in place", t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const split = migrations.findIndex(file => file.name === "0007_topic_languages.sql");
  assert.ok(split > 0);
  for (const file of migrations.slice(0, split)) db.exec(file.sql);
  const topic = randomUUID();
  db.prepare("INSERT INTO topics (id,title,created_at,updated_at) VALUES (?, 'Food', 1, 2)").run(topic);
  const reading = addPastReading(db, topic, "fr", "finished");
  const card = randomUUID();
  db.prepare(`
    INSERT INTO cards (id, topic_id, expression, target_language, translation_language, created_at, updated_at)
    VALUES (?, ?, 'soupe', 'fr', 'hu', 1, 1)
  `).run(card, topic);

  db.exec(migrations[split].sql);

  assert.equal(db.prepare("SELECT target_language FROM topics WHERE id = ?").get(topic).target_language, "fr");
  assert.equal(db.prepare("SELECT topic_id FROM readings WHERE id = ?").get(reading).topic_id, topic);
  assert.equal(db.prepare("SELECT topic_id FROM cards WHERE id = ?").get(card).topic_id, topic);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
