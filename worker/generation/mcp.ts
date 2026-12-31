import { json, type Request, type Response } from "express";
import { uuidV4 } from "../utils/uuid";
import { eventName, readingEvent, submitTool, type Submission } from "./contract";
import { checkReadingQueue, saveReading } from "./readings";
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
  if (params.name !== eventName || delivery?.mode !== "webhook" || typeof delivery.url !== "string" ||
      Object.keys(params.arguments ?? {}).length ||
      (params.ttlMs != null && (!Number.isSafeInteger(params.ttlMs) || params.ttlMs <= 0))) {
    return fail(INVALID_PARAMS, "Invalid reading subscription");
  }
  if (method === "events/unsubscribe") {
    await removeSubscription("readings", owner, delivery.url);
    return reply({});
  }
  if (typeof delivery.secret !== "string") return fail(INVALID_PARAMS, "Invalid reading subscription");
  try {
    const result = await subscribe(owner, delivery.url, delivery.secret, params.ttlMs);
    // Registration is complete. Webhook delivery has its own retries and timeout.
    waitUntil(checkReadingQueue());
    return reply(result);
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return fail(CALLBACK_VERIFICATION_FAILED, "Could not verify Work callback", {
      reason: timeout ? "timeout" : "challenge_failed",
    });
  }
}

async function handleToolCall(
  params: { name?: string; arguments?: Submission },
  { owner, reply, fail, waitUntil }: AuthenticatedContext,
) {
  if (params.name !== submitTool.name) return fail(INVALID_PARAMS, "Unknown tool");
  const result = (message: string, isError = false) =>
    reply({ content: [{ type: "text", text: message }], isError });
  if ((await activeSubscriber("readings")) !== owner) return result("No matching Work subscription.", true);

  const input = params.arguments;
  if (!input || ![input.batch_id, input.topic_id, input.reading_id].every(value =>
    typeof value === "string" && uuidV4.test(value))) {
    return result("Supply batch_id, topic_id and reading_id from the event.", true);
  }
  const status = await saveReading(input);
  if (status !== "stale" && status !== "already saved") waitUntil(checkReadingQueue());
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
      return reply({ tools: [submitTool] });
    case "events/list":
      return reply({ events: [readingEvent] });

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
