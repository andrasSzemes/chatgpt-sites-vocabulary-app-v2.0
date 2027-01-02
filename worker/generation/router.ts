import { Router } from "express";
import { checkCardQueue } from "./cards/cards";
import { checkReadingQueue } from "./readings/readings";
import { activeSubscriber } from "../subscriptions/repository";

export const generationRouter = Router();

generationRouter.get("/readings", async (_req, res) => {
  res.set("Cache-Control", "no-store").json({ connected: Boolean(await activeSubscriber("readings")) });
});

generationRouter.post(["/check", "/readings/check"], async (req, res) => {
  if (!req.is("application/json")) {
    res.status(415).end();
    return;
  }
  const task = req.path === "/check"
    ? Promise.all([checkReadingQueue(), checkCardQueue()])
    : checkReadingQueue();
  req.app.locals.waitUntil?.(task);
  res.status(204).end();
});
