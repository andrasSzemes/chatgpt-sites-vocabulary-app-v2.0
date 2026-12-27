# ChatGPT Work Integration

## Purpose

This document explains the general architecture for connecting a server-backed ChatGPT Site to a ChatGPT Work chat or dot.

It does not describe one particular application. Names such as `task.requested` and `submit_task_result` are illustrative placeholders. A real application replaces them with domain-specific events, tools, schemas, and authorization rules.

Read these protocol guides first when the underlying concepts are unfamiliar:

1. [MCP Structure](mcp/mcp-structure.md) explains MCP clients, servers, JSON-RPC, tools, and authentication.
2. [MCP Events Structure](mcp/mcp-events-structure.md) explains event discovery, subscriptions, callback verification, `eventId`, cursor, signing, delivery, and unsubscribe.

## The core mental model

An MCP server is not an AI model. It is an ordinary program that exposes named operations and data through a standard protocol.

```text
ChatGPT / Work                           Application server
AI model + MCP client                    MCP server + application code
─────────────────────                    ─────────────────────────────
understands the user's goal         →    exposes available tools
chooses and calls a tool            →    validates the arguments
interprets returned information     ←    runs code and returns data
```

The two sides have different responsibilities:

| Component | Responsibility |
| --- | --- |
| AI model | Reasoning, language understanding, planning, and choosing when to use a tool. |
| MCP client | Sends protocol requests and receives tool results or events for the AI environment. |
| MCP server | Describes operations, validates input, executes application code, and returns structured results. |
| Application storage | Persists domain data, subscriptions, tasks, results, and idempotency records. |

An MCP tool can perform completely deterministic work. It can read a database record, create a calendar entry, or calculate a value without asking an AI model to do anything.

## Four concepts that should not be mixed together

### Tool description

A tool description helps the AI decide when an operation is useful. It is short metadata, not the complete business logic and not necessarily a task prompt.

```json
{
  "name": "get_record",
  "description": "Retrieve one record that the current user is allowed to view."
}
```

### Input schema

The input schema is a machine-readable contract. It describes valid arguments and allows the server to reject malformed input.

```json
{
  "type": "object",
  "properties": {
    "recordId": { "type": "string" }
  },
  "required": ["recordId"],
  "additionalProperties": false
}
```

### Event payload

An event payload contains facts about something that happened. It may describe a task, but it does not have to contain a natural-language prompt.

```json
{
  "taskType": "example.operation",
  "input": {
    "resourceId": "resource_123"
  }
}
```

### Work instructions

Work instructions tell the AI how to behave when it receives an event or uses a tool. This is the closest part to a prompt. It belongs to the Work chat or dot configuration, not to the MCP protocol itself.

The instructions can define:

- which event to subscribe to;
- what reasoning or content-generation task to perform;
- which tools may be used for additional data;
- which result tool to call;
- how to handle missing or ambiguous information.

Keeping these four concepts separate makes the integration easier to test and change.

## Two interaction directions

### ChatGPT calls the application

This is the ordinary MCP tool flow:

```text
User asks ChatGPT to do something
               │
               ▼
ChatGPT chooses an MCP tool
               │ tools/call
               ▼
Application executes server code
               │ tool result
               ▼
ChatGPT continues the conversation
```

Use this flow when ChatGPT already has control and needs data or an action from the application.

### The application notifies ChatGPT later

This is the MCP Events flow:

```text
Application creates an event
               │ signed webhook
               ▼
Subscribed Work chat receives it
               │ AI processing
               ▼
Work may call an MCP result tool
               │
               ▼
Application stores the result
```

Use this flow when an event originates in the application and a Work chat should react asynchronously.

MCP Events extend MCP; they do not replace tools. A common asynchronous workflow uses an event in one direction and a tool call in the other.

## When AI is and is not involved

Use ordinary server code when the task is deterministic:

- database reads and writes;
- permission checks;
- calculations;
- state transitions;
- calls to conventional APIs;
- validation and formatting with fixed rules.

Use an AI model when the task genuinely needs model capabilities:

- interpreting unstructured language;
- generating or transforming content;
- reasoning over incomplete information;
- choosing among tools based on context;
- producing a judgment that cannot be expressed as a fixed algorithm.

Do not delegate validation, authorization, idempotency, or durable state management to the AI. Those remain server responsibilities.

## General architecture for a Site

A server-backed Site can serve the web application, regular API routes, and an MCP endpoint from the same Cloudflare Worker.

```text
Browser
   │ HTTPS
   ▼
ChatGPT Site / Cloudflare Worker
   ├── web application
   ├── regular API routes
   ├── POST /mcp
   └── durable storage such as D1
             ▲
             │ MCP tools and signed events
             ▼
      ChatGPT Work chat or dot
```

The Site becomes an MCP server only when it declares the capability and implements the MCP endpoint. A server-backed Site does not automatically expose MCP tools.

## Hosting declaration

A Worker-backed Site that exposes MCP can declare it in `.openai/hosting.json`:

```json
{
  "project_id": "<project-id>",
  "capabilities": ["mcp"]
}
```

The `static` field is omitted for a Worker build. Storage bindings such as D1 or R2 are added only when the application needs them.

## General project structure

The exact folders are not prescribed. A useful separation is:

```text
src/
├── worker.ts                 # fetch handler and route dispatch
├── mcp/
│   ├── endpoint.ts           # JSON-RPC routing
│   ├── tools.ts              # tool definitions and handlers
│   └── events.ts             # event definitions and subscriptions
├── application/
│   ├── contracts.ts          # runtime schemas
│   ├── tasks.ts              # application task lifecycle
│   └── authorization.ts      # domain access rules
├── webhooks/
│   ├── verification.ts       # callback verification
│   └── delivery.ts           # webhook signing and sending
└── storage/
    ├── subscriptions.ts
    └── tasks.ts
```

Protocol code, domain rules, AI instructions, and storage code should remain separate even if they are deployed in one Worker.

## Designing an application contract

MCP does not define the business fields of an application task. The application owns that contract.

A generic asynchronous contract needs at least:

- a stable task or event identifier;
- a task type;
- the input required for that task;
- a result shape;
- explicit success and failure states;
- ownership and authorization information stored on the server.

The following Zod schema is deliberately generic:

```ts
import { z } from "zod";

export const taskPayloadSchema = z.object({
  taskType: z.string().min(1).max(100),
  input: z.record(z.string(), z.unknown()),
}).strict();

export const taskResultSchema = z.object({
  eventId: z.string().uuid(),
  status: z.enum(["completed", "failed"]),
  output: z.unknown().optional(),
  error: z.string().max(4_000).optional(),
}).strict().superRefine((value, context) => {
  if (value.status === "completed" && value.output === undefined) {
    context.addIssue({
      code: "custom",
      message: "A completed task requires output.",
    });
  }

  if (value.status === "failed" && !value.error) {
    context.addIssue({
      code: "custom",
      message: "A failed task requires an error message.",
    });
  }
});
```

This is a teaching example, not a universal MCP schema. Production applications should usually replace `z.unknown()` with strict, task-specific schemas. A discriminated union is useful when different task types require different inputs and outputs.

## Durable state

Worker globals are not durable storage. Subscriptions and asynchronous tasks must survive isolate restarts and concurrent requests.

A minimal D1 design could look like this:

```sql
CREATE TABLE work_subscriptions (
  user_id TEXT PRIMARY KEY NOT NULL,
  subscription_id TEXT NOT NULL,
  callback_url TEXT NOT NULL,
  signing_secret TEXT NOT NULL,
  previous_signing_secret TEXT,
  rotation_ends_at INTEGER,
  verified_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE work_tasks (
  event_id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  task_type TEXT NOT NULL,
  input_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  result_json TEXT,
  created_at INTEGER NOT NULL,
  dispatched_at INTEGER,
  completed_at INTEGER,
  expires_at INTEGER NOT NULL
);

CREATE INDEX work_task_queue
  ON work_tasks (user_id, status, dispatched_at);
```

Possible states are application decisions rather than MCP requirements:

```text
queued → dispatched → completed
                  └→ failed
                  └→ cancelled
```

The database is the source of truth. The AI must not be the only place where task state exists.

## Generic event definition

The complete protocol fields are documented in [MCP Events Structure](mcp/mcp-events-structure.md). An application might expose a general task event like this:

```ts
export const taskRequestedEvent = {
  name: "task.requested",
  description:
    "A durable application task is ready for processing. Return the result through the designated result tool using the event's eventId.",
  delivery: ["webhook"],
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
  payloadSchema: {
    type: "object",
    properties: {
      taskType: { type: "string" },
      input: {
        type: "object",
        additionalProperties: true,
      },
    },
    required: ["taskType", "input"],
    additionalProperties: false,
  },
} as const;
```

The event definition describes the delivery contract. It does not contain the code that performs the task and does not make the MCP server into an AI.

## Generic result tool

When Work must return an asynchronous result, the application can expose a write tool:

```ts
export const submitTaskResultTool = {
  name: "submit_task_result",
  title: "Submit an asynchronous task result",
  description:
    "Return the result for a received task event using its exact top-level eventId.",
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
  },
  inputSchema: {
    type: "object",
    properties: {
      eventId: { type: "string", format: "uuid" },
      status: {
        type: "string",
        enum: ["completed", "failed"],
      },
      output: {},
      error: { type: "string" },
    },
    required: ["eventId", "status"],
    additionalProperties: false,
  },
} as const;
```

The server must still perform runtime validation, verify task ownership, ensure that the result matches the original task type, and make repeated submissions idempotent.

## Correlation with `eventId`

The `eventId` belongs to the top-level delivered MCP Event envelope. It identifies one logical event across delivery attempts.

```json
{
  "eventId": "82415c3a-a16b-4ce7-b55a-6fd98f20a923",
  "name": "task.requested",
  "timestamp": "2026-12-12T12:00:00Z",
  "data": {
    "taskType": "example.operation",
    "input": {
      "resourceId": "resource_123"
    }
  },
  "cursor": null
}
```

The same value can be used as the primary key of the durable application task and passed back through the result tool. It does not need to be duplicated inside `data`.

Retries of the same logical event keep the same `eventId`. A new logical task gets a new `eventId`.

## MCP endpoint composition

The `/mcp` endpoint routes protocol methods. Domain work should be delegated to application services rather than implemented directly in one large switch statement.

```ts
async function handleMcp(request: Request): Promise<Response> {
  const message = await request.json<McpRequest>();

  switch (message.method) {
    case "server/discover":
      return rpcResult(message.id, {
        supportedVersions: ["2026-07-28"],
        capabilities: {
          tools: {},
          events: {},
        },
        serverInfo: {
          name: "example-application",
          version: "1.0.0",
        },
      });

    case "tools/list":
      return rpcResult(message.id, {
        tools: [submitTaskResultTool],
      });

    case "tools/call":
      return callApplicationTool(message);

    case "events/list":
      return rpcResult(message.id, {
        events: [taskRequestedEvent],
      });

    case "events/subscribe":
      return subscribeToEvents(message);

    case "events/unsubscribe":
      return unsubscribeFromEvents(message);

    default:
      return rpcMethodNotFound(message.id);
  }
}
```

The generic JSON-RPC envelopes and error rules are explained in [MCP Structure](mcp/mcp-structure.md).

## End-to-end asynchronous lifecycle

### Subscription

1. A Work chat discovers the MCP server and its events.
2. Work calls `events/subscribe` with an OpenAI-managed callback URL.
3. The server verifies the callback challenge.
4. The server stores the subscription and signing secret durably.

### Task creation

1. Something happens in the application.
2. The server authenticates and authorizes the user.
3. It validates the application input.
4. It generates an `eventId`.
5. It stores a queued task before attempting delivery.

### Event delivery

1. The dispatcher selects a queued task atomically.
2. It builds the MCP Event envelope.
3. It signs the webhook using the active subscription secret.
4. It sends the event to the stored callback URL.
5. It records the delivery outcome.

An HTTP success confirms receipt by the callback infrastructure. It does not prove that the AI completed the task.

### AI processing

1. The subscribed Work chat receives the event.
2. Its instructions determine what to do with the event data.
3. The AI may reason, generate content, or call other MCP tools.
4. It calls the result tool with the unchanged `eventId`.

### Result acceptance

1. The MCP server authenticates the caller.
2. It finds the task by `eventId` and user ownership.
3. It validates the result against the original task type.
4. It stores the result exactly once.
5. It returns tool success.

The browser can poll a regular application API, receive a push update, or refresh server-rendered state. This browser-facing mechanism is an application choice, not part of MCP.

## AI instructions for a Work chat

The Work chat needs behavioral instructions in addition to the protocol contracts. A generic starting point is:

```text
Subscribe to the task.requested event from the connected application.

When an event arrives:
1. Read taskType and input from the event data.
2. Follow the application-specific rules configured for that task type.
3. Use connected read tools when more authorized data is required.
4. Call submit_task_result exactly once with the event's top-level eventId.
5. Return status completed with a schema-valid output, or status failed with
   a concise error when the task cannot be completed safely.

Never invent identifiers, permissions, or missing application data.
```

This instruction is intentionally incomplete until the application defines what each task type means. The MCP schema defines valid structure; the Work instruction defines AI behavior; server code enforces the final rules.

## Reliability rules

- Store a task before sending its event.
- Claim queued tasks atomically so concurrent requests do not dispatch them twice.
- Treat webhook delivery as at-least-once and make result submission idempotent.
- Keep the same `eventId` for retries of one logical event.
- Use a new `eventId` for a new logical task.
- Separate delivery state from completion state.
- Define expiry and cancellation behavior explicitly.
- Never assume Worker memory will survive another request.
- Record enough metadata to diagnose delivery without logging secrets or sensitive payloads.

## Security boundaries

- Sites authenticates MCP requests and checks Site visibility before forwarding them.
- The MCP server must still enforce domain-specific authorization.
- Bind stored tasks and subscriptions to the authenticated Site-scoped user ID.
- Treat callback URLs as untrusted network destinations and apply the protections described in the Events guide.
- Store signing secrets only in server-side durable storage.
- Validate all tool arguments and event data at runtime.
- Do not place credentials or unnecessary personal data in event payloads.
- Do not let AI output directly authorize privileged actions.

## Choosing the simplest architecture

Not every integration needs MCP Events.

| Requirement | Appropriate mechanism |
| --- | --- |
| ChatGPT needs to read data or perform an immediate action | Ordinary MCP tool |
| The browser needs a deterministic server operation | Regular application API |
| The application must notify a Work chat later | MCP Event |
| The task requires no model reasoning | Server code, even if invoked through MCP |
| The task requires model reasoning after an application event | MCP Event plus Work instructions, optionally followed by a result tool |

Start with tools only. Add MCP Events only when the application truly needs the reverse, asynchronous direction.

## Minimal implementation sequence

1. Implement a stateless `POST /mcp` endpoint.
2. Add `server/discover`, `tools/list`, and one harmless tool.
3. Publish and verify the Site-created plugin connection.
4. Add durable storage for subscriptions and tasks.
5. Implement event discovery and subscription verification.
6. Add one event type with a strict payload schema.
7. Persist one task before delivery.
8. Sign and deliver the event.
9. Add one idempotent result tool.
10. Configure a Work chat to subscribe, process, and return a result.
11. Test retries, duplicate results, expiry, authorization, and secret rotation.

This produces one complete vertical slice before the application adds domain-specific operations.

## Official references

- [MCP server concepts](https://developers.openai.com/plugins/concepts/mcp-server)
- [MCP Events](https://developers.openai.com/plugins/build/mcp-events)
- [Hosting a plugin with ChatGPT Sites](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)
- [Creating and using ChatGPT Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)
