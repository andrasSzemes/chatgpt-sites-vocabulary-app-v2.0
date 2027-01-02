import { mkdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { sqliteBatch } from "./db/sqliteBatch.mjs";

mkdirSync(".local", { recursive: true });
const db = new DatabaseSync(".local/vocabulary.sqlite");

const { entries } = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
const version = db.prepare("PRAGMA user_version").get().user_version;
for (const { idx, tag } of entries.slice(version)) {
  const migration = readFileSync(`drizzle/${tag}.sql`, "utf8");
  const split = tag === "0007_topic_languages" ? readFileSync("db/splitLegacyTopics.sql", "utf8") : "";
  db.exec(`BEGIN;\n${migration}\n${split}\nPRAGMA user_version = ${idx + 1};\nCOMMIT;`);
}

export async function query(sql, ...values) {
  return db.prepare(sql).all(...values);
}

export async function batch(statements) {
  return sqliteBatch(db, statements);
}

export function closeDatabase() {
  db.close();
}
