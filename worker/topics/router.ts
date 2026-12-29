import { Router, json, type ErrorRequestHandler, type RequestHandler } from "express";
import { createTopic, listTopics, updateTopic, type Query } from "./repository";

const invalidTopic = { error: "Enter a single-line title and an optional description." };

const validateTopic: RequestHandler = (req, res, next) => {
  if (!req.is("application/json")) {
    res.status(415).end();
    return;
  }

  const input = req.body;
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  if (!title || /[\r\n]/.test(title) ||
      (input.description != null && typeof input.description !== "string")) {
    res.status(400).json(invalidTopic);
    return;
  }

  req.body = { title, description: input.description?.trim() || null };
  next();
};

const topicError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.type === "entity.parse.failed" || error instanceof URIError) {
    res.status(400).json(invalidTopic);
    return;
  }
  if (error.status === 413 || error.status === 415) {
    res.status(error.status).end();
    return;
  }

  console.error("Topic request failed", error);
  res.status(500).json({ error: "Could not access topics." });
};

export function createTopicsRouter(query: Query) {
  const router = Router({ caseSensitive: true, strict: true });
  const parseJson = json({ limit: "2mb" });

  router.get("/topics", async (req, res) => {
    const language = req.query.language;
    if (typeof language !== "string" || !language) {
      res.status(400).end();
      return;
    }

    const topics = await listTopics(query, language);
    res.set("Cache-Control", "no-store").json(topics);
  });

  router.post("/topics", parseJson, validateTopic, async (req, res) => {
    const topic = await createTopic(query, req.body);
    res.status(201).json(topic);
  });

  router.put<{ id: string }>("/topics/:id", parseJson, validateTopic, async (req, res) => {
    const updated = await updateTopic(query, req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: "Topic not found." });
      return;
    }
    res.json(updated);
  });

  router.use(topicError);
  return router;
}
