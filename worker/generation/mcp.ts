import { json, type Request, type Response } from "express";
import { uuidV4 } from "../utils/uuid";
import { confirmedCardIds, markCardsAsSavedTool } from "../cards/anki";
import { markCardsAsSaved } from "../cards/repository";
import { events } from "./events";
import { checkCardQueue, saveCard } from "./cards/cards";
import { submitCardTool, type CardSubmission } from "./cards/contract";
import { submitReadingTool, type ReadingSubmission } from "./readings/contract";
import { checkReadingQueue, saveReading } from "./readings/readings";
import { subscribe } from "../subscriptions/service";
import { activeSubscriber, removeSubscription } from "../subscriptions/repository";

const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const SIGN_IN_REQUIRED = -32001;
const CALLBACK_VERIFICATION_FAILED = -32015;

export const mcpJson = json({ limit: "256kb" });

type WaitUntil = (task: Promise<unknown>) => void;

type AuthenticatedContext = ReturnType<typeof createRpcResponses> & {
  owner: string;
  waitUntil: WaitUntil;
};

type SubscriptionParams = {
  name?: string;
  delivery?: { mode?: string; url?: string; secret?: string };
  arguments?: object;
  ttlMs?: number;
};

function createRpcResponses(res: Response, id: unknown) {
  return {
    reply(result: object) {
      return res.json({ jsonrpc: "2.0", id, result });
    },
    fail(code: number, message: string, data?: object) {
      return res.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message, data } });
    },
  };
}

function hasValidVersionAndMethod(jsonrpc: unknown, method: unknown) {
  return jsonrpc === "2.0" && typeof method === "string";
}

function isNotification(id: unknown) {
  return id === undefined;
}

function isParameterObject(params: unknown) {
  return params !== null && typeof params === "object" && !Array.isArray(params);
}

async function handleSubscription(
  method: "events/subscribe" | "events/unsubscribe",
  params: SubscriptionParams,
  { owner, reply, fail, waitUntil }: AuthenticatedContext,
) {
  const delivery = params.delivery;
  const type = params.name === events.cards.name ? "cards" :
    params.name === events.readings.name ? "readings" : null;
  if (!type || delivery?.mode !== "webhook" || typeof delivery.url !== "string" ||
      Object.keys(params.arguments ?? {}).length ||
      (params.ttlMs != null && (!Number.isSafeInteger(params.ttlMs) || params.ttlMs <= 0))) {
    return fail(INVALID_PARAMS, "Invalid subscription");
  }
  if (method === "events/unsubscribe") {
    await removeSubscription(type, owner, delivery.url);
    return reply({});
  }
  if (typeof delivery.secret !== "string") return fail(INVALID_PARAMS, "Invalid subscription");
  try {
    const result = await subscribe(type, owner, delivery.url, delivery.secret, params.ttlMs);
    // Registration is complete. Webhook delivery has its own retries and timeout.
    waitUntil(type === "cards" ? checkCardQueue() : checkReadingQueue());
    return reply(result);
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return fail(CALLBACK_VERIFICATION_FAILED, "Could not verify Work callback", {
      reason: timeout ? "timeout" : "challenge_failed",
    });
  }
}

function isUuid(value: unknown) {
  return typeof value === "string" && uuidV4.test(value);
}

async function handleToolCall(
  params: { name?: string; arguments?: unknown },
  { owner, reply, fail, waitUntil }: AuthenticatedContext,
) {
  const result = (message: string, isError = false) =>
    reply({ content: [{ type: "text", text: message }], isError });

  // Anki confirmations come from the signed-in chat, independently of Work subscriptions.
  if (params.name === markCardsAsSavedTool.name) {
    const ids = confirmedCardIds(params.arguments);
    if (!ids) return result("Supply card_ids as a non-empty array of card UUIDs.", true);

    const summary = await markCardsAsSaved(ids);
    return reply({ content: [{ type: "text", text: JSON.stringify(summary) }], structuredContent: summary });
  }

  const type = params.name === submitCardTool.name ? "cards" :
    params.name === submitReadingTool.name ? "readings" : null;
  if (!type) return fail(INVALID_PARAMS, "Unknown tool");
  if ((await activeSubscriber(type)) !== owner) return result("No matching Work subscription.", true);

  const input = params.arguments;
  if (!input || typeof input !== "object" || !("batch_id" in input) || !("topic_id" in input) ||
      !isUuid(input.batch_id) || !isUuid(input.topic_id)) {
    return result("Supply batch_id and topic_id from the event.", true);
  }

  let status;
  if (type === "cards") {
    if (!("card_id" in input) || !isUuid(input.card_id) ||
        !("target_language" in input) || typeof input.target_language !== "string") {
      return result("Supply card_id and target_language from the event.", true);
    }
    status = await saveCard(input as CardSubmission);
  } else {
    if (!("reading_id" in input) || !isUuid(input.reading_id)) {
      return result("Supply reading_id from the event.", true);
    }
    status = await saveReading(input as ReadingSubmission);
  }

  if (status !== "stale" && status !== "already saved") {
    waitUntil(type === "cards" ? checkCardQueue() : checkReadingQueue());
  }
  return result(status, status === "stale");
}

export async function handleMcp(req: Request, res: Response, waitUntil: WaitUntil) {
  const { jsonrpc, id, method, params = {} } = req.body ?? {};
  res.set("Cache-Control", "no-store");
  const { reply, fail } = createRpcResponses(res, id);

  if (!hasValidVersionAndMethod(jsonrpc, method)) {
    return fail(INVALID_REQUEST, "Invalid Request");
  }
  if (isNotification(id)) {
    return res.status(202).end();
  }
  if (!isParameterObject(params)) {
    return fail(INVALID_PARAMS, "Invalid parameters");
  }

  const capabilities = { tools: {}, events: {} };
  const serverInfo = { name: "vocabulary-readings", version: "1.0.0" };

  // Sites authenticates the private Site's caller. Never take identity from tool arguments.
  const owner = req.get("oai-authenticated-user-id");

  switch (method) {
    case "server/discover":
      return reply({ resultType: "complete", supportedVersions: ["2026-07-28"], capabilities, serverInfo });
    case "initialize":
      return reply({ protocolVersion: params.protocolVersion ?? "2025-03-26", capabilities, serverInfo });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: [submitReadingTool, submitCardTool, markCardsAsSavedTool] });
    case "events/list":
      return reply({ events: Object.values(events) });

    case "events/subscribe":
    case "events/unsubscribe":
      if (!owner) return fail(SIGN_IN_REQUIRED, "Sign in to the Site first.");
      return handleSubscription(method, params, { owner, reply, fail, waitUntil });

    case "tools/call":
      if (!owner) return fail(SIGN_IN_REQUIRED, "Sign in to the Site first.");
      return handleToolCall(params, { owner, reply, fail, waitUntil });

    default:
      return fail(METHOD_NOT_FOUND, "Method not found");
  }
}
