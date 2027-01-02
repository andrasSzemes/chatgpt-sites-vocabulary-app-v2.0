import { Router, json, type ErrorRequestHandler } from "express";
import { uuidV4 } from "../utils/uuid";
import { checkReadingQueue } from "../generation/readings/readings";
import { closeReading, getLibrary, getReading, getInventory, requestReadings } from "./repository";

const readingError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.type === "entity.parse.failed" || error instanceof URIError) {
    res.status(400).end();
    return;
  }
  if (error.status === 413 || error.status === 415) {
    res.status(error.status).end();
    return;
  }

  console.error("Reading request failed", error);
  res.status(500).json({ error: "Could not access readings." });
};

export const readingsRouter = Router({ mergeParams: true, caseSensitive: true, strict: true });

readingsRouter.use((req, res, next) => {
  const language = req.query.language;
  if (typeof language !== "string" || !["fr", "en", "de", "hu", "es", "it", "nl"].includes(language)) {
    res.status(400).end();
    return;
  }
  res.locals.language = language;
  res.set("Cache-Control", "no-store");
  next();
});

readingsRouter.get<{ id: string }>("/", async (req, res) => {
  const library = await getLibrary(req.params.id, res.locals.language);
  if (!library) {
    res.status(404).end();
    return;
  }
  res.json(library);
});

readingsRouter.get<{ id: string }>("/inventory", async (req, res) => {
  res.json(await getInventory(req.params.id, res.locals.language));
});

readingsRouter.get<{ id: string; readingId: string }>("/:readingId", async (req, res) => {
  const reading = await getReading(req.params.id, res.locals.language, req.params.readingId);
  if (!reading) {
    res.status(404).end();
    return;
  }
  res.json(reading);
});

readingsRouter.patch<{ id: string; readingId: string }>("/:readingId", json(), async (req, res) => {
  const status = req.body?.status;
  if (status !== "finished" && status !== "discarded") {
    res.status(400).end();
    return;
  }

  const closed = await closeReading(req.params.id, res.locals.language, req.params.readingId, status);
  res.status(closed ? 204 : 409).end();
});

readingsRouter.post<{ id: string }>("/", json({ limit: "100kb" }), async (req, res) => {
  const readings = req.body?.readings;
  if (!Array.isArray(readings) || !readings.length) {
    res.status(400).end();
    return;
  }

  const ids = new Set<string>();
  for (const reading of readings) {
    const { id, level } = reading ?? {};
    if (typeof id !== "string" || !uuidV4.test(id) || ids.has(id) ||
        typeof level !== "string" || !/^[ABC][12]$/.test(level)) {
      res.status(400).end();
      return;
    }
    ids.add(id);
  }

  const result = await requestReadings(req.params.id, res.locals.language, readings);
  // Check the queue immediately so generation can start even if the learner closes the app before the next timer tick.
  if (result === "created") {
    const task = checkReadingQueue();
    req.app.locals.waitUntil?.(task);
  }
  const statuses = { created: 201, replayed: 200, missing: 404, conflict: 409 };
  res.status(statuses[result]).end();
});

readingsRouter.use(readingError);
