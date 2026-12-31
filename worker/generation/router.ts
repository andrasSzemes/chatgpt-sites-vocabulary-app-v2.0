import { Router } from "express";
import { checkReadingQueue } from "./readings";
import { activeSubscriber } from "../subscriptions/repository";

export const generationRouter = Router();

generationRouter.get("/readings", async (_req, res) => {
  res.set("Cache-Control", "no-store").json({ connected: Boolean(await activeSubscriber("readings")) });
});

generationRouter.post("/readings/check", async (req, res) => {
  if (!req.is("application/json")) {
    res.status(415).end();
    return;
  }
  const task = checkReadingQueue();
  req.app.locals.waitUntil?.(task);
  res.status(204).end();
});
