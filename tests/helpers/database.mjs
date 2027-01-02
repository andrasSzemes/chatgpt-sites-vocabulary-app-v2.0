import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { createServer } from "vite";
import { sqliteBatch } from "../../db/sqliteBatch.mjs";

export const migrations = readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()
  .map(name => ({ name, sql: readFileSync("drizzle/" + name, "utf8") }));

export function insertTopic(db, title = "Food", language = "fr") {
  const id = randomUUID();
  db.prepare(`
    INSERT INTO topics (id, target_language, title, created_at, updated_at)
    VALUES (?, ?, ?, 1, 1)
  `).run(id, language, title);
  return id;
}

// Run worker modules against an isolated SQLite database with the production migrations.
export async function setupDatabase(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  for (const file of migrations) db.exec(file.sql);

  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, ws: false },
    resolve: { alias: { "#database": resolve("worker/database.ts") } },
    plugins: [{
      name: "test-database",
      enforce: "pre",
      load: id => id === resolve("worker/database.ts") ? "export const { query, batch } = globalThis.testDatabase" : null,
    }],
  });
  t.after(() => vite.close());
  globalThis.testDatabase = {
    query: async (sql, ...args) => db.prepare(sql).all(...args),
    batch: async statements => sqliteBatch(db, statements),
  };
  t.after(() => { delete globalThis.testDatabase; });
  return { db, vite };
}
