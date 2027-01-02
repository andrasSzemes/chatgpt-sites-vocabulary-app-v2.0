import { Router, json, type ErrorRequestHandler } from "express";
import { uuidV4 } from "../utils/uuid";
import { createCard, getCardList, withdrawCard } from "./repository";

export const cardsRouter = Router({ caseSensitive: true, strict: true });

cardsRouter.get("/", async (req, res) => {
  const { topic_id, language } = req.query;
  if (typeof topic_id !== "string" || !uuidV4.test(topic_id) ||
      typeof language !== "string" || !language) {
    res.status(400).end();
    return;
  }

  const list = await getCardList(topic_id, language);
  if (!list) {
    res.status(404).end();
    return;
  }
  res.set("Cache-Control", "no-store").json(list);
});

cardsRouter.post("/", json({ limit: "160kb" }), async (req, res) => {
  const { card_id, source } = req.body ?? {};
  if (typeof card_id !== "string" || !uuidV4.test(card_id) ||
      source?.type !== "reading" || typeof source.id !== "string" || !uuidV4.test(source.id) ||
      typeof source.expression !== "string") {
    res.status(400).end();
    return;
  }

  const result = await createCard(card_id, source);
  if (result === "invalid") {
    res.status(422).json({ error: "Select a word or phrase within one paragraph and try again." });
    return;
  }
  if (result === "missing" || result === "conflict") {
    res.status(result === "missing" ? 404 : 409).end();
    return;
  }
  res.json(result);
});

cardsRouter.delete<{ cardId: string }>("/:cardId", async (req, res) => {
  const readingId = req.query.reading_id;
  if (typeof readingId !== "string" || !uuidV4.test(readingId) || !uuidV4.test(req.params.cardId)) {
    res.status(400).end();
    return;
  }
  const result = await withdrawCard(readingId, req.params.cardId);
  const statuses = { removed: 204, locked: 409, missing: 404 };
  res.status(statuses[result]).end();
});

const cardError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413 || error.status === 415) {
    res.status(error.status).end();
    return;
  }
  console.error("Card request failed", error);
  res.status(500).json({ error: "Could not update cards." });
};

cardsRouter.use(cardError);
