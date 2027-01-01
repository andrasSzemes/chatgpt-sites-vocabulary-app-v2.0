import express from "express";
import { waitUntil } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import html from "../dist/client/index.html?raw";
import { topicsRouter } from "./topics/router";
import { handleMcp, mcpJson } from "./generation/mcp";
import { generationRouter } from "./generation/router";
import { cardsRouter } from "./cards/router";
import { readingsRouter } from "./readings/router";

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
    }
  }
}

const app = express();
app.locals.waitUntil = waitUntil;
app.disable("x-powered-by");
app.enable("case sensitive routing");
app.enable("strict routing");

app.get("/", (_req, res) => {
  res.type("html").send(html);
});

app.post("/mcp", mcpJson, (req, res) => handleMcp(req, res, waitUntil));
app.use("/api/generation", generationRouter);
app.use("/api/cards", cardsRouter);
app.use("/api/topics", topicsRouter);
app.use("/api/topics/:id/readings", readingsRouter);

app.use((_req, res) => {
  res.status(404).end();
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });
