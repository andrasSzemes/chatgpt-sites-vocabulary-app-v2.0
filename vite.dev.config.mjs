import { fileURLToPath } from "node:url";
import express from "express";
import { defineConfig } from "vite";

// Use the same API locally, with SQLite in place of the hosted D1 binding.
export default defineConfig({
  resolve: {
    alias: { "#database": fileURLToPath(new URL("./database.local.mjs", import.meta.url)) },
  },
  plugins: [{
    name: "local-api",
    apply: "serve",
    async configureServer(server) {
      const { closeDatabase } = await server.ssrLoadModule("/database.local.mjs");
      server.httpServer?.once("close", closeDatabase);
      const { topicsRouter } = await server.ssrLoadModule("/worker/topics/router.ts");
      const { cardsRouter } = await server.ssrLoadModule("/worker/cards/router.ts");
      const { readingsRouter } = await server.ssrLoadModule("/worker/readings/router.ts");
      const { generationRouter } = await server.ssrLoadModule("/worker/generation/router.ts");
      const api = express();
      api.disable("x-powered-by");
      api.enable("case sensitive routing");
      api.enable("strict routing");

      api.use("/generation", generationRouter);
      api.use("/cards", cardsRouter);
      api.use("/topics", topicsRouter);
      api.use("/topics/:id/readings", readingsRouter);
      api.use((_req, res) => res.status(404).end());
      server.middlewares.use("/api", api);
    },
  }],
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"] },
  },
});
