import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { setupDatabase } from "./helpers/database.mjs";

const text = "🍎 Léa regarde le marché. Léa regarde le marché.\n\nElle rentre chez elle.";
const sentences = ["🍎 Léa regarde le marché.", "Léa regarde le marché.", "Elle rentre chez elle."];
const translations = sentences.map((sentence, i) => {
  const start = text.indexOf(sentence, i ? sentences[0].length : 0);
  return { start, end: start + sentence.length, translation: "Traduction " + i };
});

async function reader(t) {
  const { db, vite } = await setupDatabase(t);
  const { readingsRouter } = await vite.ssrLoadModule("/worker/readings/router.ts");
  const { cardsRouter } = await vite.ssrLoadModule("/worker/cards/router.ts");
  const api = express();
  api.use("/api/topics/:id/readings", readingsRouter);
  api.use("/api/cards", cardsRouter);
  const server = api.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));

  const topic = randomUUID();
  const id = randomUUID();
  db.prepare("INSERT INTO topics (id, title, created_at, updated_at) VALUES (?, 'Market', 1, 1)").run(topic);
  db.prepare(`
    INSERT INTO readings (id, topic_id, target_language, difficulty_level, title, text, translations,
                          status, created_at, updated_at)
    VALUES (?, ?, 'fr', 'B2', 'Samedi', ?, ?, 'ai_completed', 1, 1)
  `).run(id, topic, text, JSON.stringify(translations));

  const url = `http://127.0.0.1:${server.address().port}/api`;
  const library = url + "/topics/" + topic + "/readings";
  const article = library + "/" + id;
  const view = article + "?language=fr";
  const send = (path, method, data) => fetch(path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  });
  const select = (expression, card_id = randomUUID(), start = text.indexOf(expression)) => ({
    card_id, source: { type: "reading", id, expression, start, end: start + expression.length },
  });
  return {
    id, db, topic, vite, select, article,
    load: async () => (await fetch(view)).json(),
    list: async () => (await fetch(library + "?language=fr")).json(),
    close: status => send(view, "PATCH", { status }),
    save: data => send(url + "/cards", "POST", data),
    undo: (cardId, readingId = id) => fetch(url + "/cards/" + cardId + "?reading_id=" + readingId, { method: "DELETE" }),
    cards: () => db.prepare("SELECT * FROM cards ORDER BY rowid").all(),
  };
}

test("the reading loads its saved translations and the current topic title in its language", async t => {
  const { topic, article, db, load, close, list } = await reader(t);
  db.prepare("UPDATE topics SET title = 'Renamed' WHERE id = ?").run(topic);
  const row = await load();
  assert.equal(row.topic, "Renamed");
  assert.equal(row.level, "B2");
  assert.equal(row.translation_language, "hu");
  assert.deepEqual(row.translations, translations);
  assert.deepEqual(row.highlights, []);
  assert.equal((await fetch(article + "?language=de")).status, 404);
  assert.equal((await close("finished")).status, 409);
  assert.equal((await close("ai_processing")).status, 400);
  assert.equal((await close("discarded")).status, 204);
  assert.equal((await fetch(article + "?language=fr")).status, 404);
  assert.deepEqual((await list()).readings, []);
});

test("a Hungarian reading returns English as its translation language", async t => {
  const { db, id, article } = await reader(t);
  db.prepare("UPDATE readings SET target_language = 'hu' WHERE id = ?").run(id);
  const response = await fetch(article + "?language=hu");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).translation_language, "en");
});

test("retries keep the UUID, timestamp, source offsets and only one card", async t => {
  const { id, topic, db, load, select, save, cards, list, close, undo } = await reader(t);
  const input = select(" regarde le ");
  const first = await save(input);
  assert.equal(first.status, 200);
  const mark = await first.json();
  assert.equal(mark.expression, "regarde le");
  assert.equal(mark.start, text.indexOf(mark.expression));
  assert.equal(mark.card_id, input.card_id);
  assert.deepEqual(await (await save(input)).json(), mark);
  assert.equal((await save(select("Léa", input.card_id))).status, 409);
  assert.equal(cards().length, 1);
  const [card] = cards();
  assert.equal(card.expression, mark.expression);
  assert.equal(card.topic_id, topic);
  assert.equal(card.status, "ai_pending");
  assert.equal(card.created_at, mark.created_at);
  assert.equal(card.source_context.slice(card.source_focus_start, card.source_focus_end), card.expression);
  assert.equal(card.source_focus_start, mark.start);
  assert.equal(card.target_language, "fr");
  assert.equal(card.translation_language, "hu");
  assert.deepEqual((await load()).highlights, [mark]);
  assert.equal((await list()).readings[0].in_progress, true);
  assert.equal((await close("discarded")).status, 409);
  assert.equal((await close("finished")).status, 204);
  assert.deepEqual((await list()).readings, []);
  const row = db.prepare("SELECT * FROM readings WHERE id = ?").get(id);
  assert.equal(row.status, "finished");
  assert.ok(row.finished_at > 0);
  assert.equal(cards()[0].created_at, mark.created_at);
  assert.equal((await save(select("Léa"))).status, 404);
  assert.equal((await undo(input.card_id)).status, 204);
  assert.deepEqual(cards(), []);
  assert.equal(db.prepare("SELECT highlights FROM readings WHERE id = ?").get(id).highlights, "[]");
});

test("overlapping selections survive independent writes, retries and selective withdrawal", async t => {
  const { vite, select, save, cards, load, undo, list } = await reader(t);
  const { sentenceParts, readingParagraphs } = await vite.ssrLoadModule("/frontend/utils/readingText.ts");
  const requests = [select("regarde"), select("Léa regarde le"), select("marché", randomUUID(), text.lastIndexOf("marché"))];
  for (const request of requests) assert.equal((await save(request)).status, 200);
  const { highlights } = await load();
  assert.equal(highlights.length, 3);
  assert.equal(readingParagraphs(text, translations).length, 2);
  const visible = marks => sentenceParts(translations[0], marks)
    .filter(part => part.highlight).map(part => text.slice(part.start, part.end));
  assert.deepEqual(visible(highlights), ["Léa regarde le"]);
  assert.equal((await undo(requests[1].card_id, randomUUID())).status, 404);
  assert.equal(cards().length, 3);
  assert.equal((await undo(requests[1].card_id)).status, 204);
  assert.deepEqual(visible((await load()).highlights), ["regarde"]);
  assert.equal((await undo(requests[0].card_id)).status, 204);
  assert.equal((await undo(requests[2].card_id)).status, 204);
  assert.deepEqual((await load()).highlights, []);
  assert.equal((await list()).readings[0].in_progress, false);
  assert.equal((await (await save(requests[0])).json()).card_id, requests[0].card_id);
  assert.equal(cards().length, 1);
});

test("the 60-second boundary and processing status are both enforced on the server", async t => {
  const { db, select, save, load, undo, cards } = await reader(t);
  const clock = t.mock.method(Date, "now", () => 1_800_000_000_000);
  const input = select("marché");
  const other = select("rentre");
  const mark = await (await save(input)).json();
  await save(other);
  db.prepare("UPDATE cards SET status = 'ai_processing' WHERE id = ?").run(input.card_id);
  assert.equal((await undo(input.card_id)).status, 409);
  clock.mock.mockImplementation(() => mark.created_at + 59_999);
  assert.equal((await undo(other.card_id)).status, 204);
  db.prepare("UPDATE cards SET status = 'ai_pending'").run();
  clock.mock.mockImplementation(() => mark.created_at + 60_000);
  assert.equal((await undo(input.card_id)).status, 409);
  assert.equal(cards().length, 1);
  assert.deepEqual((await load()).highlights, [mark]);
  db.exec("DELETE FROM cards");
  assert.deepEqual((await load()).highlights, [mark]);
});

test("the server rejects forged ranges, punctuation and multi-paragraph selections", async t => {
  const { select, save, cards, load, vite } = await reader(t);
  for (const request of [select("Léa", randomUUID(), 0), select("."), select(" "), select("marché.\n\nElle"), select("absent")]) {
    assert.equal((await save(request)).status, 422);
  }
  assert.equal((await save({ ...select("Léa"), card_id: "bad" })).status, 400);
  assert.deepEqual(cards(), []);
  assert.deepEqual((await load()).highlights, []);

  const { sourceContext } = await vite.ssrLoadModule("/worker/cards/utils/sourceContext.ts");
  const words = Array.from({ length: 60 }, (_, i) => String(i)).join(" ");
  const value = words + "  a été\n\n" + words;
  const start = value.indexOf("a été");
  const result = sourceContext(value, { start, end: start + 5, expression: "a été" });
  assert.equal(result.context, words.split(" ").slice(10).join(" ") + "  a été\n\n" + words.split(" ").slice(0, 50).join(" "));
  assert.equal(result.context.slice(result.focusStart, result.focusEnd), "a été");
});

test("a failed card write never leaves a half-saved highlight", async t => {
  const { db, vite, select, cards, load } = await reader(t);
  const { createCard } = await vite.ssrLoadModule("/worker/cards/repository.ts");
  db.exec(`CREATE TRIGGER stop_highlight BEFORE UPDATE OF highlights ON readings
    BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END;`);
  const request = select("marché");
  await assert.rejects(createCard(request.card_id, request.source), /Simulated failure/);
  assert.deepEqual(cards(), []);
  assert.deepEqual((await load()).highlights, []);
});

test("a failed withdrawal keeps the card and the matching highlight together", async t => {
  const { db, vite, select, save, cards, load, id } = await reader(t);
  const { withdrawCard } = await vite.ssrLoadModule("/worker/cards/repository.ts");
  const mark = await (await save(select(sentences[0]))).json();
  db.exec(`CREATE TRIGGER stop_removal BEFORE UPDATE OF highlights ON readings
    BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END;`);

  await assert.rejects(withdrawCard(id, mark.card_id), /Simulated failure/);
  assert.equal(cards()[0].id, mark.card_id);
  assert.deepEqual((await load()).highlights, [mark]);
});
