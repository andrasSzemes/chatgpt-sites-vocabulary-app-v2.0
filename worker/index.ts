import express from "express";
import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";
import html from "../dist/client/index.html?raw";
import { createTopicsRouter } from "./topics/router";

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
    }
  }
}

const app = express();
app.disable("x-powered-by");
app.enable("case sensitive routing");
app.enable("strict routing");

app.get("/", (_req, res) => {
  res.type("html").send(html);
});

app.use("/api", createTopicsRouter(async (sql, ...values) => {
  const { results } = await env.DB.prepare(sql).bind(...values).all();
  return results;
}));

app.use((_req, res) => {
  res.status(404).end();
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });
