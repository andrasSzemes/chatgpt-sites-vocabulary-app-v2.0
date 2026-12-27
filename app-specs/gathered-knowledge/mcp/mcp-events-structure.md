# MCP Events Structure: A Beginner's Guide

## What MCP Events are

**MCP Events** let ChatGPT subscribe to future updates from an MCP server.

Ordinary MCP tools are client-initiated:

```text
ChatGPT ── tools/call ──▶ MCP server
ChatGPT ◀── tool result ── MCP server
```

MCP Events add server-initiated notification after a subscription exists:

```text
Application ── signed webhook event ──▶ ChatGPT Work
```

Events do not replace MCP tools. A common asynchronous workflow uses both:

```text
Application ── event ──▶ ChatGPT Work
Application ◀── tool call with result ── ChatGPT Work
```

Read [MCP Structure](mcp-structure.md) first if JSON-RPC, tools, MCP clients, and MCP servers are unfamiliar.

## When to use MCP Events

Use events when ChatGPT should act after something happens later, without a person manually starting another prompt at that moment.

Examples:

- a new support ticket arrives;
- a document receives a review comment;
- a build finishes;
- a Site queues an AI task;
- a monitored record changes.

Do not use events merely to return the immediate result of a normal tool call. Use an ordinary tool result for synchronous request/response work.

## Supported ChatGPT surfaces

MCP Events are designed for:

- Work chats on ChatGPT web;
- Work chats in the desktop app with Cloud selected;
- dots where event-triggered work is supported.

Workspace plugin and event-task controls still apply.

## The complete lifecycle

```text
1. Server advertises events capability
2. ChatGPT calls events/list
3. User asks Work to monitor an event
4. ChatGPT calls events/subscribe
5. Server verifies ChatGPT's callback
6. Server stores the subscription
7. Application event occurs
8. Server sends a signed webhook
9. ChatGPT acknowledges with HTTP 2xx
10. Work processes the event asynchronously
11. Subscription refreshes or is unsubscribed later
```

## Main concepts

| Concept | Meaning |
| --- | --- |
| Event definition | Declares an event name, filters, delivery modes, and payload schema. |
| Subscription | Durable agreement to send matching future events to one callback. |
| Callback URL | ChatGPT-controlled HTTPS endpoint supplied during subscription. |
| Signing secret | `whsec_...` key used to sign verification and event webhook requests. |
| `eventId` | Unique identity of one event delivery lifecycle. |
| `cursor` | Opaque replay/resume checkpoint for an ordered event stream. |
| Event data | Application payload validated against `payloadSchema`. |
| Webhook acknowledgement | HTTP `2xx` confirming receipt, not completion of AI work. |

## Protocol and transport requirements

This project uses:

- an authenticated `POST /mcp` endpoint;
- JSON-RPC 2.0 requests and responses;
- MCP 2.0 protocol version `2026-07-28`;
- webhook delivery;
- persistent subscription storage;
- outbound HTTPS from the MCP server to ChatGPT callbacks.

OpenAI's MCP Events integration does not currently use polling or streaming delivery. The `gap` and `terminated` control notifications from the draft event design are not supported by this integration.

## 1. Advertise event support

The server announces both tools and events through `server/discover`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {},
      "events": {}
    },
    "serverInfo": {
      "name": "vocabulary-study",
      "version": "1.0.0"
    }
  }
}
```

`capabilities.events` tells ChatGPT that the server implements:

- `events/list`;
- `events/subscribe`;
- `events/unsubscribe`.

Advertising the capability without implementing all three methods creates a broken integration.

## 2. Define and list events

ChatGPT calls `events/list` to discover available event types:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "events/list",
  "params": {}
}
```

The result contains event definitions:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "events": [
      {
        "name": "study.requested",
        "description": "A learner requested a vocabulary operation.",
        "delivery": ["webhook"],
        "inputSchema": {
          "type": "object",
          "properties": {},
          "additionalProperties": false
        },
        "payloadSchema": {
          "type": "object",
          "properties": {
            "operation": {
              "type": "string",
              "enum": ["next_batch", "translate"]
            },
            "targetLanguage": {
              "type": "string"
            }
          },
          "required": ["operation", "targetLanguage"],
          "additionalProperties": false
        }
      }
    ]
  }
}
```

### Event definition fields

| Field | Status | Meaning |
| --- | --- | --- |
| `name` | Required | Stable event type, for example `study.requested`. |
| `description` | Required for a useful integration | Explains what happened and how the event should be understood. |
| `delivery` | Required | Supported modes; use `["webhook"]`. |
| `inputSchema` | Required | JSON Schema for subscription filter arguments. |
| `payloadSchema` | Required | JSON Schema for the event's `data` object. |

`inputSchema` and `payloadSchema` serve different purposes:

```text
inputSchema   → what the user subscribes to
payloadSchema → what each delivered event contains
```

Example with a filter:

```json
{
  "name": "comment.created",
  "inputSchema": {
    "type": "object",
    "properties": {
      "documentId": {
        "type": "string"
      }
    },
    "required": ["documentId"],
    "additionalProperties": false
  }
}
```

The server must apply filters before delivery. Only return events the connected account is allowed to discover.

## 3. Receive `events/subscribe`

When a user asks Work to monitor an event, ChatGPT sends:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "events/subscribe",
  "params": {
    "name": "study.requested",
    "arguments": {},
    "delivery": {
      "mode": "webhook",
      "url": "https://receiver.example.com/mcp-events/callback_123",
      "secret": "whsec_<base64-encoded-signing-key>"
    },
    "cursor": null,
    "ttlMs": 604800000
  }
}
```

### Subscribe fields

| Field | Status | Meaning |
| --- | --- | --- |
| `name` | Required | Must match an event returned by `events/list`. |
| `arguments` | Required for subscription identity | Filter values matching `inputSchema`; use `{}` for no filters. |
| `delivery.mode` | Required | Must be `"webhook"`. |
| `delivery.url` | Required | ChatGPT callback URL to verify and store. |
| `delivery.secret` | Required | `whsec_` signing key whose Base64 value decodes to 24–64 bytes. |
| `cursor` | Optional or `null` | Previous replay position. Use `null` initially or for non-replayable events. |
| `ttlMs` | Optional | Requested lifetime in milliseconds. `null` requests no expiration. |

Before accepting the subscription:

1. Authenticate the caller.
2. Authorize the event and filters.
3. Validate `name` and `arguments` against the event definition.
4. Validate the signing secret.
5. validate the callback URL and destination.
6. Send a signed verification challenge.
7. Store the subscription only after successful verification.

## Subscription identity

A subscription needs a deterministic identity derived from:

```text
authenticated principal
+ callback URL
+ event name
+ canonical filter arguments
```

Canonicalize argument objects before hashing so key order does not create duplicate subscriptions.

```ts
async function subscriptionId(value: {
  userId: string;
  callbackUrl: string;
  name: string;
  canonicalArguments: string;
}) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return "sub_" + Array.from(
    new Uint8Array(hash),
    byte => byte.toString(16).padStart(2, "0"),
  ).join("");
}
```

Repeated subscribe calls with the same identity should update the existing subscription rather than create duplicates.

## 4. Verify the callback

Before sending application data, send a signed, single-use verification challenge:

```json
{
  "type": "verification",
  "challenge": "single-use-random-value"
}
```

The callback must return HTTP `2xx` and echo the value:

```json
{
  "challenge": "single-use-random-value"
}
```

The server must compare the response in constant time before activating the subscription.

Verification uses a unique `webhook-id`, not an application `eventId`:

```text
webhook-id: verify-<unique-id>
webhook-timestamp: <Unix seconds>
webhook-signature: v1,<signature>
X-MCP-Subscription-Id: <subscription-id>
```

Cache successful verification for a bounded period by authenticated principal and callback identity. This avoids unnecessary verification on routine subscription refresh while still limiting trust duration.

## 5. Return the subscription result

After verification and durable storage:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "id": "sub_123",
    "refreshBefore": "2026-12-19T12:00:00Z",
    "cursor": null,
    "truncated": false
  }
}
```

| Field | Status | Meaning |
| --- | --- | --- |
| `id` | Required | Deterministic subscription ID. |
| `refreshBefore` | Required | Granted expiration, or `null` only for a granted non-expiring subscription. |
| `cursor` | Required by this lifecycle | Server-confirmed replay checkpoint, or `null`. |
| `truncated` | Required | Whether requested replay history was unavailable. |

Use JSON-RPC error `-32015` when callback verification fails, with structured `data.reason` such as `invalid_url`, `challenge_failed`, or `timeout`.

## 6. Store subscriptions durably

A minimal D1 table:

```sql
CREATE TABLE event_subscriptions (
  owner_id TEXT NOT NULL,
  subscription_id TEXT PRIMARY KEY NOT NULL,
  event_name TEXT NOT NULL,
  arguments_json TEXT NOT NULL,
  callback_url TEXT NOT NULL,
  signing_secret TEXT NOT NULL,
  previous_signing_secret TEXT,
  rotation_ends_at INTEGER,
  verified_at INTEGER NOT NULL,
  expires_at INTEGER
);
```

Store the owner, event name, canonical filters, callback, secret, verification time, expiration, and optional key-rotation state.

Never store subscription state only in Worker memory. Do not send secrets to the browser or write them to logs.

## 7. Build the delivered event

An application event uses this envelope:

```json
{
  "eventId": "82415c3a-a16b-4ce7-b55a-6fd98f20a923",
  "name": "study.requested",
  "timestamp": "2026-12-12T12:00:00Z",
  "data": {
    "operation": "translate",
    "targetLanguage": "fr"
  },
  "cursor": null
}
```

### Required event fields

| Field | Status | Meaning |
| --- | --- | --- |
| `eventId` | Required | Unique event identity preserved across retries. |
| `name` | Required | Exact subscribed event name. |
| `timestamp` | Required | Occurrence time as ISO 8601 with a timezone. |
| `data` | Required | Application data matching `payloadSchema`. |
| `cursor` | Required by this lifecycle | Replay checkpoint, or `null` when replay is unsupported. |

Keep application data inside `data`. A top-level `type` is reserved for protocol control notifications such as callback verification.

## Why `eventId` is required

The `eventId` is the identity of one logical event across its full delivery lifecycle.

It serves four roles:

1. **Delivery identity:** uniquely identifies the event received by Work.
2. **Webhook signing:** becomes the `webhook-id` included in the signature input.
3. **Retry and deduplication:** stays unchanged across retries of the same event.
4. **Application correlation:** can identify the D1 task and the later result tool call in a one-event/one-result workflow.

It is not the JSON-RPC `id` and not the subscription `id`:

```text
JSON-RPC id     → one MCP request and response
subscription id → one durable subscription
eventId         → one logical event across retries and processing
```

The event ID is already top-level. Do not duplicate it inside `data` unless the application's data model has a distinct business identifier with a different lifecycle.

## What `cursor` means

The `cursor` is an opaque resume checkpoint for a replayable event stream. It is not an event identifier, timestamp, database ID, or offset that ChatGPT should interpret.

```text
Stored stream:        event A ── event B ── event C ── event D
                                  ▲
Saved checkpoint:              cursor_B

Refresh with cursor_B → resume after that checkpoint
```

For replayable events:

1. Store an ordered event log durably.
2. Put an opaque checkpoint in delivered events.
3. Accept the saved cursor on subscription refresh.
4. Resume without skipping events still awaiting delivery.
5. Return `truncated: true` if the requested history is no longer retained.

Example replayable cursor:

```json
{
  "eventId": "82415c3a-a16b-4ce7-b55a-6fd98f20a923",
  "name": "study.requested",
  "timestamp": "2026-12-12T12:00:00Z",
  "data": {
    "operation": "translate",
    "targetLanguage": "fr"
  },
  "cursor": "study-events:v1:00000042"
}
```

The token is illustrative. Clients store and return it unchanged; only the server interprets it.

For a non-replayable event type, consistently use `cursor: null` in:

- the subscribe request;
- the subscribe result;
- every event.

Missed events cannot be recovered through MCP Events in this mode. Application-level durable queues and retry can still resend the same event with the same `eventId`.

## 8. Sign the webhook

Both verification and application events use Standard Webhooks signatures.

### Required headers

| Header | Required value |
| --- | --- |
| `Content-Type` | `application/json` |
| `webhook-id` | Event `eventId`, or a unique verification message ID. |
| `webhook-timestamp` | Signing time in Unix seconds. |
| `webhook-signature` | Standard Webhooks HMAC signature. |
| `X-MCP-Subscription-Id` | Stored subscription ID. |

The signature covers:

```text
webhook-id + "." + webhook-timestamp + "." + exact request body bytes
```

Serialize the body once, sign it, and send those exact bytes.

```ts
import { Webhook } from "standardwebhooks";

type Target = {
  id: string;
  url: string;
  secret: string;
};

export async function postSignedWebhook(
  target: Target,
  webhookId: string,
  payload: unknown,
  validatedWebhookFetch: typeof fetch,
) {
  const body = JSON.stringify(payload);
  if (new TextEncoder().encode(body).byteLength > 256 * 1024) {
    throw new Error("Webhook payload exceeds 256 KiB.");
  }

  const signedAt = new Date();
  const signer = new Webhook(target.secret);

  return validatedWebhookFetch(target.url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
    headers: {
      "Content-Type": "application/json",
      "webhook-id": webhookId,
      "webhook-timestamp": String(Math.floor(signedAt.getTime() / 1000)),
      "webhook-signature": signer.sign(webhookId, signedAt, body),
      "X-MCP-Subscription-Id": target.id,
    },
    body,
  });
}
```

The `validatedWebhookFetch` wrapper is not optional production hardening. Callback URLs are supplied externally and must be treated as SSRF-sensitive.

It must:

- require HTTPS;
- reject credentials, fragments, and unexpected ports;
- resolve and validate destination addresses at connection time;
- block private, loopback, link-local, and other non-public addresses;
- connect to the validated address while preserving TLS hostname verification;
- disable proxies and redirects;
- apply timeouts and bound response reads.

## 9. Send the event

Load the matching active subscription, authorize it again, build the event, and send one signed POST:

```ts
const event = {
  eventId,
  name: "study.requested",
  timestamp: new Date().toISOString(),
  data: {
    operation: "translate",
    targetLanguage: "fr",
  },
  cursor: null,
};

const response = await postSignedWebhook(
  subscription,
  event.eventId,
  event,
  validatedWebhookFetch,
);
```

An HTTP `2xx` response means ChatGPT accepted the event. Processing continues asynchronously. It does not confirm that Work started, completed, or produced a result.

## Delivery and retry rules

- Send one complete event per request.
- Keep the body at or below 256 KiB.
- Preserve the same `eventId` across retries.
- Generate a new signing timestamp and signature for each retry.
- Retry transient network failures and `5xx` responses with exponential backoff and bounded attempts.
- Do not retry `410` or `413` responses.
- Expect duplicate and out-of-order delivery.
- Make downstream write tools idempotent.
- Do not create a new logical event merely because one delivery outcome was ambiguous.

## 10. Refresh subscriptions and rotate keys

ChatGPT calls `events/subscribe` again before `refreshBefore`.

Treat refresh as an idempotent upsert:

- derive the same subscription identity;
- extend the granted lifetime;
- update filters and replay cursor safely;
- replace the signing secret when a new one is supplied.

During a short secret-rotation window, keep the previous secret and sign with both old and new keys using space-separated Standard Webhooks signatures.

Stop delivering after the granted expiration. Recheck the owner's access throughout the subscription lifetime.

## 11. Unsubscribe

ChatGPT sends the original identity fields without the secret:

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "events/unsubscribe",
  "params": {
    "name": "study.requested",
    "arguments": {},
    "delivery": {
      "mode": "webhook",
      "url": "https://receiver.example.com/mcp-events/callback_123"
    }
  }
}
```

The server should:

1. authenticate and authorize the caller;
2. derive the same subscription ID;
3. delete or deactivate the subscription;
4. stop future delivery;
5. return an empty result;
6. succeed even when the subscription is already absent.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {}
}
```

## Minimal MCP method routing

The event methods live on the same `/mcp` endpoint as tools:

```ts
if (message.method === "server/discover") {
  return rpcResult(id, {
    resultType: "complete",
    supportedVersions: ["2026-07-28"],
    capabilities: { tools: {}, events: {} },
  });
}

if (message.method === "events/list") {
  return rpcResult(id, { events: [studyRequestedEvent] });
}

if (message.method === "events/subscribe") {
  return subscribeToEvent(authenticatedUser, message.params);
}

if (message.method === "events/unsubscribe") {
  return unsubscribeFromEvent(authenticatedUser, message.params);
}
```

Keep protocol routing thin. Put subscription persistence, callback verification, signing, and delivery in separate modules.

## Security checklist

- Authenticate subscribe, refresh, and unsubscribe calls.
- Authorize every event type and filter.
- Return only events the account may discover.
- Validate all subscription parameters at runtime.
- Require a valid 24–64 byte `whsec_` signing key.
- Require and verify HTTPS callbacks.
- Prevent SSRF and DNS rebinding.
- Block redirects and non-public destinations.
- Verify callbacks with signed, single-use challenges.
- Compare challenges in constant time.
- Protect signing secrets from browser code and logs.
- Recheck access during the subscription lifetime.
- Bound payload sizes, response reads, timeouts, and retry attempts.
- Treat user-authored event text as data, not model instructions.
- Prevent feedback loops between event delivery and write tools.

## End-to-end test plan

1. Verify `server/discover` advertises `events`.
2. Verify `events/list` returns valid definitions and schemas.
3. Start a Work cloud chat and request a subscription.
4. Confirm the MCP server receives `events/subscribe`.
5. Confirm callback URL validation and signed verification succeed.
6. Confirm the subscription persists across Worker restarts.
7. Trigger a matching application event.
8. Confirm the callback returns `2xx`.
9. Confirm Work receives the expected event data.
10. Retry the same event and verify the same `eventId` is used.
11. Test invalid signatures and expired subscriptions.
12. Test callback timeout, redirect, private address, `5xx`, `410`, and `413`.
13. Test duplicate and out-of-order events.
14. Test subscription refresh and secret rotation.
15. Test replay cursor behavior or consistent `cursor: null` behavior.
16. Unsubscribe and verify delivery stops.
17. Revoke account access and verify delivery stops.

## Smallest useful first version

Start with:

```text
1 event type
1 subscription per user
webhook delivery only
cursor: null
finite subscription TTL
D1 subscription storage
bounded retry
```

Verify this lifecycle completely before adding filtered subscriptions, replay, multiple event types, batching controls, or complex queueing.

## Relationship to the vocabulary integration

The vocabulary application uses:

- `study.requested` as its event type;
- D1 to store subscriptions and pending tasks;
- the event `eventId` as its task and result-correlation key;
- `cursor: null` initially;
- a normal MCP tool to return the completed result.

See [ChatGPT Work Integration](../chatgpt-worker-integration.md) for the application-specific implementation.

## Official references

- [MCP Events](https://developers.openai.com/plugins/build/mcp-events)
- [MCP server concepts](https://developers.openai.com/plugins/concepts/mcp-server)
- [Hosting a plugin with ChatGPT Sites](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)
