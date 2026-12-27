# MCP Structure: A Beginner's Guide

## What MCP is

The **Model Context Protocol (MCP)** is a standard way for an AI client to discover and call capabilities provided by an external server.

Without MCP, every AI integration needs a custom API contract and custom instructions. With MCP, the server describes its capabilities in a format the AI client understands:

```text
User asks ChatGPT to do something
                 │
                 ▼
        ChatGPT discovers tools
                 │
                 ▼
        ChatGPT chooses a tool
                 │
                 ▼
       MCP server runs the action
                 │
                 ▼
        Structured result returns
```

MCP does not replace the application's ordinary web API. It adds an AI-facing interface alongside it.

## The main participants

| Participant | Responsibility |
| --- | --- |
| User | Describes the desired outcome in natural language. |
| MCP client | Discovers capabilities, selects tools, and sends MCP requests. ChatGPT or Codex is the client in this project. |
| MCP server | Advertises tools, validates calls, executes application logic, and returns results. |
| Tool | One controlled operation exposed by the MCP server. |
| Plugin | The package ChatGPT installs and connects so it can reach the MCP server. |
| Application | Owns the business logic, database, authorization rules, and user interface. |

## MCP in a ChatGPT Site

A ChatGPT Site can host its web application and MCP server in the same project:

```text
Browser
   │
   ├──────── Site pages and API routes
   │
   ▼
Cloudflare Worker
   ├──────── Web application
   ├──────── D1 / R2 access
   └──────── POST /mcp
                   ▲
                   │ Site-hosted plugin
                   │
               ChatGPT / Codex
```

The browser and ChatGPT may call different routes, but they can share the same server-side services and database.

## MCP, plugins, and tools are different concepts

- **MCP** is the protocol.
- **MCP server** is the server implementation that speaks the protocol.
- **Tool** is an operation exposed by that server.
- **Plugin** is how ChatGPT discovers, installs, connects, and grants access to the MCP server.
- **Site** is the hosting environment in this project.

A plugin can contain instructions, an MCP server, or both. An MCP server can expose several tools.

## Tools versus MCP Events

Basic MCP tool calls are initiated by the AI client:

```text
ChatGPT ── tools/call ──▶ MCP server
ChatGPT ◀── tool result ── MCP server
```

MCP Events add the opposite trigger direction: the external application can notify a subscribed Work chat later through a signed webhook.

```text
Application ── signed event ──▶ ChatGPT Work
```

Events build on MCP; they do not replace tools. See [MCP Events Structure](mcp-events-structure.md) for the complete event lifecycle.

## Transport and endpoint

The Site exposes a stable authenticated HTTP endpoint:

```text
POST https://<site-host>/mcp
Content-Type: application/json
```

The request and response bodies use JSON-RPC 2.0. For the Sites integration described here, prefer MCP 2.0 protocol version `2026-07-28`.

The endpoint should be stateless. Durable state belongs in D1 or another persistent service, not in Worker globals.

## JSON-RPC request envelope

Every MCP call is wrapped in a JSON-RPC request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {}
}
```

| Field | Status | Meaning |
| --- | --- | --- |
| `jsonrpc` | Required | Must be `"2.0"`. |
| `id` | Required for request/response calls | Correlates this request with its response. It is not a business-record ID. |
| `method` | Required | Selects the MCP operation. |
| `params` | Method-dependent | Contains inputs for the selected method. |

## JSON-RPC responses

A successful response contains `result`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {}
}
```

A protocol-level failure contains `error`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "error": {
    "code": -32602,
    "message": "Invalid parameters.",
    "data": {
      "reason": "validation_failed"
    }
  }
}
```

| Field | Status | Meaning |
| --- | --- | --- |
| `jsonrpc` | Required | Must be `"2.0"`. |
| `id` | Required | Matches the request ID. |
| `result` | Required on success | Method-specific result object. |
| `error.code` | Required on protocol error | Numeric error code. |
| `error.message` | Required on protocol error | Short human-readable message. |
| `error.data` | Optional | Structured diagnostic information. |

Never include both `result` and `error` in the same JSON-RPC response.

## Server discovery

Before calling tools, the client asks what the server supports. MCP 2.0 uses `server/discover`.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {}
}
```

A tool-only server can return:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {}
    },
    "serverInfo": {
      "name": "vocabulary-study",
      "version": "1.0.0"
    }
  }
}
```

| Result field | Status | Meaning |
| --- | --- | --- |
| `resultType` | Required for this MCP 2.0 response | `"complete"` indicates a complete result. |
| `supportedVersions` | Required | Protocol versions supported by the server. |
| `capabilities.tools` | Required when exposing tools | Announces `tools/list` and `tools/call`. |
| `capabilities.events` | Required when exposing MCP Events | Announces the event methods. |
| `serverInfo` | Recommended | Server name and implementation version. |

Only advertise capabilities the server actually implements.

## Tool discovery with `tools/list`

The client calls `tools/list` to receive the available tool definitions:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list",
  "params": {}
}
```

Example result:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "tools": [
      {
        "name": "list_studied_expressions",
        "title": "List studied expressions",
        "description": "Lists expressions already shown to the signed-in learner.",
        "inputSchema": {
          "type": "object",
          "properties": {
            "topic": {
              "type": "string"
            },
            "targetLanguage": {
              "type": "string"
            }
          },
          "required": ["topic", "targetLanguage"],
          "additionalProperties": false
        },
        "annotations": {
          "readOnlyHint": true
        }
      }
    ]
  }
}
```

### Tool definition fields

| Field | Status | Meaning |
| --- | --- | --- |
| `name` | Required | Stable machine-readable tool name. |
| `inputSchema` | Required | JSON Schema for tool arguments. |
| `description` | Strongly recommended | Helps the model select and use the tool correctly. |
| `title` | Optional | Human-readable display title. |
| `annotations` | Optional | Hints such as read-only, destructive, or idempotent behavior. |
| `outputSchema` | Optional | Schema for structured tool output. |

Good tool design matters because the model uses the name, description, and schema to decide whether and how to call it.

## Tool execution with `tools/call`

The client invokes a tool by name:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "list_studied_expressions",
    "arguments": {
      "topic": "travel",
      "targetLanguage": "fr"
    }
  }
}
```

| Parameter | Status | Meaning |
| --- | --- | --- |
| `name` | Required | Must match a tool returned by `tools/list`. |
| `arguments` | Required when the tool has inputs | Must match `inputSchema`; use `{}` for a no-argument tool. |

## Tool results

A tool result should always contain model-readable content:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "Found 2 expressions."
      }
    ],
    "structuredContent": {
      "expressions": ["bonjour", "au revoir"]
    }
  }
}
```

| Result field | Status | Meaning |
| --- | --- | --- |
| `content` | Required | MCP content blocks; a concise text block is the safest default. |
| `structuredContent` | Optional | Machine-readable result data. |
| `isError` | Optional | Set to `true` when the tool ran but the application operation failed. |

### Protocol errors versus tool errors

Use a JSON-RPC error when the protocol request itself is invalid:

- malformed JSON;
- invalid JSON-RPC envelope;
- unknown method;
- invalid method-level parameters.

Use a tool result with `isError: true` when `tools/call` is valid but the application action cannot complete:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "isError": true,
    "content": [
      {
        "type": "text",
        "text": "The requested topic does not exist."
      }
    ]
  }
}
```

This distinction lets the client tell a broken protocol call from a normal application-level failure.

## Runtime validation

JSON Schema helps the client construct arguments, but the server must still validate every call at runtime.

```ts
import { z } from "zod";

const listExpressionsInput = z.object({
  topic: z.string().min(1).max(100),
  targetLanguage: z.string().min(2).max(35),
}).strict();

const parsed = listExpressionsInput.safeParse(params.arguments);
if (!parsed.success) {
  return toolError(id, "A topic and target language are required.");
}
```

Validate types, lengths, enum values, ownership, permissions, and current database state. Treat model-generated arguments as untrusted input.

## Authentication and authorization in Sites

Sites authenticates MCP requests before forwarding them to the Site and includes identity headers such as:

- `oai-authenticated-user-id`;
- `oai-authenticated-user-email`;
- optional `oai-authenticated-user-full-name`.

Use the Site-scoped user ID as the durable owner key. Email is suitable for display or contact, not as the primary record key.

Authentication proves who the caller is. The tool must still authorize the specific action:

```text
Authentication: Who is calling?
Authorization:  May this caller read or change this record?
Validation:     Is the requested operation valid now?
```

Every database read or write involving user-owned data should include the authenticated user ID in its query conditions.

## Sites hosting manifest

A Site-hosted MCP server needs the MCP capability in `.openai/hosting.json`:

```json
{
  "project_id": "<sites-project-id>",
  "d1": "DB",
  "r2": null,
  "capabilities": ["mcp"]
}
```

This enables MCP hosting, but it does not define the tools. Runtime discovery still happens through `server/discover` and `tools/list`.

Because the Site has server-side code, the build must create:

```text
dist/server/index.js
```

See [Sites hosting manifest and its variants](../sites-hosting-json.md) for the full manifest reference.

## Minimal TypeScript MCP endpoint

The following endpoint implements discovery, tool listing, and one tool call without events:

```ts
type RpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const tools = [{
  name: "echo_text",
  description: "Returns the supplied text.",
  inputSchema: {
    type: "object",
    properties: {
      text: { type: "string", minLength: 1, maxLength: 1_000 },
    },
    required: ["text"],
    additionalProperties: false,
  },
}];

function rpcResult(id: RpcRequest["id"], result: unknown) {
  return Response.json({ jsonrpc: "2.0", id: id ?? null, result });
}

function rpcError(id: RpcRequest["id"], code: number, message: string) {
  return Response.json({
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code, message },
  });
}

export async function POST(request: Request) {
  const message = await request.json().catch(() => null) as RpcRequest | null;
  const id = message?.id ?? null;

  if (!message || message.jsonrpc !== "2.0" || !message.method) {
    return rpcError(id, -32600, "Invalid JSON-RPC request.");
  }

  if (message.method === "server/discover") {
    return rpcResult(id, {
      resultType: "complete",
      supportedVersions: ["2026-07-28"],
      capabilities: { tools: {} },
      serverInfo: { name: "example-site", version: "1.0.0" },
    });
  }

  if (message.method === "tools/list") {
    return rpcResult(id, { tools });
  }

  if (message.method === "tools/call") {
    const name = message.params?.name;
    const args = message.params?.arguments as Record<string, unknown> | undefined;

    if (name !== "echo_text") {
      return rpcResult(id, {
        isError: true,
        content: [{ type: "text", text: "Unknown tool." }],
      });
    }

    if (typeof args?.text !== "string" || !args.text) {
      return rpcResult(id, {
        isError: true,
        content: [{ type: "text", text: "A non-empty text value is required." }],
      });
    }

    return rpcResult(id, {
      content: [{ type: "text", text: args.text }],
      structuredContent: { text: args.text },
    });
  }

  return rpcError(id, -32601, "Method not found.");
}
```

In a Vinext Site this route normally lives at `app/mcp/route.ts`, producing `POST /mcp`.

## Recommended source structure

```text
app/
└── mcp/
    ├── route.ts          # JSON-RPC routing
    └── tools.ts          # tool definitions

lib/
├── tool-contracts.ts     # runtime schemas and TypeScript types
└── services/             # reusable business logic

db/
├── schema.ts
└── queries.ts
```

Keep MCP transport code thin. Tool implementations should call the same service layer used by the Site's ordinary API routes.

## Publish and connect

For a Site-hosted MCP server:

1. Add `"mcp"` to the Site manifest capabilities.
2. Implement and test `POST /mcp`.
3. Publish the Site as its owner.
4. Sites creates or updates the associated plugin.
5. Install and connect the plugin.
6. Mention the plugin in a supported ChatGPT or Codex chat.
7. Test a read-only tool first.
8. Republish after changing tool definitions so the plugin can refresh discovery.

Site access and plugin access are separate. A person may be able to view the Site without having its plugin installed or connected.

## Tool-design guidelines

- Give each tool one clear responsibility.
- Use stable, descriptive names.
- Write descriptions for model decision-making, not marketing copy.
- Keep schemas strict and bounded.
- Separate read tools from write tools.
- Mark read-only, destructive, and idempotent behavior accurately.
- Return concise text plus structured data when useful.
- Make write operations safe against duplicate calls.
- Never expose arbitrary database queries, URLs, or generic proxy operations.
- Keep secrets, credentials, and internal diagnostics out of tool results.

## Security checklist

- Authenticate every private tool call.
- Authorize every record access server-side.
- Validate all arguments at runtime.
- Treat tool descriptions, user content, and model output as untrusted data.
- Use least-privilege tools instead of general-purpose actions.
- Require explicit user intent for consequential writes.
- Make writes idempotent where possible.
- Avoid returning sensitive data the user does not need.
- Log identifiers and outcomes, not credentials or full private payloads.
- Keep durable state in D1 or another persistent store, not Worker memory.

## Minimal test plan

1. Send invalid JSON and verify a JSON-RPC parse error.
2. Send an invalid envelope and verify `-32600`.
3. Call `server/discover` and verify the protocol version and capabilities.
4. Call `tools/list` and validate every tool schema.
5. Call each tool with valid arguments.
6. Call each tool with missing, malformed, oversized, and unknown arguments.
7. Verify unauthenticated and unauthorized access is rejected.
8. Verify tool-level failures use `isError: true`.
9. Verify duplicate write calls do not duplicate changes.
10. Publish and test the same tools through the installed Site-hosted plugin.

## Next steps

- For asynchronous application-to-ChatGPT notifications, continue with [MCP Events Structure](mcp-events-structure.md).
- For the vocabulary application's complete two-way workflow, see [ChatGPT Work Integration](../chatgpt-worker-integration.md).
- For the Worker runtime itself, see [Minimal Cloudflare Worker](../minimal-cloudflare-worker.md).

## Official references

- [MCP server concepts](https://developers.openai.com/plugins/concepts/mcp-server)
- [Hosting a plugin with ChatGPT Sites](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)
- [MCP Events](https://developers.openai.com/plugins/build/mcp-events)
