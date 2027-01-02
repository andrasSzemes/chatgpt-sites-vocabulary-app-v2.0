import { Router, json, type ErrorRequestHandler, type RequestHandler } from "express";
import { listTopics, createTopic, updateTopic, discardTopic } from "./repository";

function isSupportedLanguage(value: unknown): value is string {
  return typeof value === "string" && ["fr", "en", "de", "hu", "es", "it", "nl"].includes(value);
}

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

  req.body.title = title;
  req.body.description = input.description?.trim() || null;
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

export const topicsRouter = Router({ caseSensitive: true, strict: true });
const parseJson = json({ limit: "2mb" });

topicsRouter.get("/", async (req, res) => {
  const language = req.query.language;
  if (!isSupportedLanguage(language)) {
    res.status(400).end();
    return;
  }

  const topics = await listTopics(language);
  res.set("Cache-Control", "no-store").json(topics);
});

topicsRouter.post("/", parseJson, validateTopic, async (req, res) => {
  const { title, description, language } = req.body;
  if (!isSupportedLanguage(language)) {
    res.status(400).end();
    return;
  }

  const topic = await createTopic({ title, description, target_language: language });
  res.status(201).json(topic);
});

topicsRouter.put<{ id: string }>("/:id", parseJson, validateTopic, async (req, res) => {
  const updated = await updateTopic(req.params.id, req.body);
  if (!updated) {
    res.status(404).json({ error: "Topic not found." });
    return;
  }
  res.json(updated);
});

topicsRouter.delete<{ id: string }>("/:id", async (req, res) => {
  const result = await discardTopic(req.params.id);
  if (result === "missing") {
    res.status(404).json({ error: "Topic not found." });
    return;
  }
  if (result === "blocked") {
    res.status(409).json({ error: "This topic still has unfinished readings or linked cards." });
    return;
  }
  res.status(204).end();
});

topicsRouter.use(topicError);
