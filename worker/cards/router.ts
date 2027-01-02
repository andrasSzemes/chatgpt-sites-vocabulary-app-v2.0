import { Router, json, type ErrorRequestHandler } from "express";
import { uuidV4 } from "../utils/uuid";
import {
  approveCard,
  createCard,
  deleteCard,
  getCardList,
  regenerateCard,
  withdrawCard,
  withdrawExampleCard,
} from "./repository";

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
      (source?.type !== "reading" && source?.type !== "card") ||
      typeof source.id !== "string" || !uuidV4.test(source.id) ||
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

cardsRouter.param("cardId", (_req, res, next, cardId) => {
  if (!uuidV4.test(cardId)) {
    res.status(400).end();
    return;
  }
  next();
});

// Undo a selection only within its correction period. Always require the source.
cardsRouter.delete("/:cardId", async (req, res) => {
  const { cardId } = req.params;
  const { reading_id, source_card_id } = req.query;
  const sourceId = reading_id ?? source_card_id;
  if (Object.keys(req.query).length !== 1 || typeof sourceId !== "string" || !uuidV4.test(sourceId)) {
    res.status(400).end();
    return;
  }
  const result = reading_id
    ? await withdrawCard(sourceId, cardId)
    : await withdrawExampleCard(sourceId, cardId);
  const statuses = { removed: 204, locked: 409, missing: 404 };
  res.status(statuses[result]).end();
});

// Actions in the list apply only to completed cards.
cardsRouter.delete("/completed/:cardId", async (req, res) => {
  const deleted = await deleteCard(req.params.cardId);
  res.status(deleted ? 204 : 409).end();
});

cardsRouter.post("/:cardId/regenerate", async (req, res) => {
  const updated = await regenerateCard(req.params.cardId);
  res.status(updated ? 204 : 409).end();
});

cardsRouter.post("/:cardId/approve", async (req, res) => {
  const updated = await approveCard(req.params.cardId);
  res.status(updated ? 204 : 409).end();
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
