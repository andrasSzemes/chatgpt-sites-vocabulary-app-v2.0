import { mkdirSync, readFileSync } from "node:fs";
import express from "express";
import { defineConfig } from "vite";
import { createTopicsRouter } from "./worker/topics/router.ts";

// Use the same topic API locally, with SQLite in place of the hosted D1 binding.
export default defineConfig({
  plugins: [{
    name: "local-topics",
    apply: "serve",
    async configureServer(server) {
      const { DatabaseSync } = await import("node:sqlite");
      mkdirSync(".local", { recursive: true });
      const db = new DatabaseSync(".local/vocabulary.sqlite");
      server.httpServer?.once("close", () => db.close());

      const { entries } = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
      const version = db.prepare("PRAGMA user_version").get().user_version;
      for (const { idx, tag } of entries.slice(version)) {
        const migration = readFileSync(`drizzle/${tag}.sql`, "utf8");
        db.exec(`BEGIN;\n${migration}\nPRAGMA user_version = ${idx + 1};\nCOMMIT;`);
      }

      const api = express();
      api.disable("x-powered-by");
      api.use(createTopicsRouter(async (sql, ...args) => db.prepare(sql).all(...args)));
      api.use((_req, res) => res.status(404).end());
      server.middlewares.use("/api", api);
    },
  }],
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"] },
  },
});
