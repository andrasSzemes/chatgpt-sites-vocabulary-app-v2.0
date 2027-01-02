import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setupWork } from "./helpers/work.mjs";

async function setup(t) {
  const { db, topic, rpc } = await setupWork(t);

  function add(status) {
    const id = randomUUID();
    db.prepare(`
      INSERT INTO cards (id, topic_id, target_language, translation_language, expression,
        status, created_at, updated_at)
      VALUES (?, ?, 'fr', 'hu', 'marché', ?, 1, 1)
    `).run(id, topic, status);
    return id;
  }

  return {
    add,
    get: id => db.prepare("SELECT status, updated_at FROM cards WHERE id = ?").get(id),
    confirm: (args, owner) => rpc("tools/call", { name: "mark_cards_as_saved", arguments: args }, owner),
  };
}

test("Anki confirmations report each distinct ID and update only approved cards", async t => {
  const { add, get, confirm } = await setup(t);
  const first = add("anki_ready");
  const second = add("anki_ready");
  const saved = add("anki_saved");
  const unapproved = add("ai_completed");
  const pending = add("ai_pending");
  const missing = randomUUID();

  const { result } = await confirm({ card_ids: [first, missing, unapproved, saved, second, first, pending] });
  const expected = {
    saved: [first, saved, second],
    not_found: [missing],
    wrong_status: [{ id: unapproved, status: "ai_completed" }, { id: pending, status: "ai_pending" }],
  };
  assert.deepEqual(result.structuredContent, expected);
  assert.deepEqual(JSON.parse(result.content[0].text), expected);
  assert.equal(get(first).status, "anki_saved");
  assert.equal(get(second).status, "anki_saved");
  assert.equal(get(saved).updated_at, 1);
  assert.equal(get(unapproved).status, "ai_completed");
  assert.equal(get(pending).status, "ai_pending");
  assert.equal(get(missing), undefined);
});

test("a single confirmation can be replayed without changing the saved timestamp", async t => {
  const { add, get, confirm } = await setup(t);
  const id = add("anki_ready");
  const args = { card_ids: [id] };
  const initial = await confirm(args);
  assert.deepEqual(initial.result.structuredContent.saved, [id]);
  const timestamp = get(id).updated_at;
  assert.ok(timestamp > 1);
  t.mock.method(Date, "now", () => timestamp + 1000);
  assert.deepEqual((await confirm(args)).result, initial.result);
  assert.equal(get(id).updated_at, timestamp);
});

test("Anki confirmation requires sign-in and validates the whole request before writing", async t => {
  const { add, get, confirm } = await setup(t);
  const id = add("anki_ready");
  assert.equal((await confirm({ card_ids: [id] }, null)).error.code, -32001);
  for (const args of [{}, { card_ids: [] }, { card_ids: id }, { card_ids: [id, "bad"] },
    { card_ids: [id, null] }, { card_ids: [id], status: "anki_saved" }]) {
    assert.equal((await confirm(args)).result.isError, true);
  }
  assert.equal(get(id).status, "anki_ready");
  assert.equal(get(id).updated_at, 1);
});
