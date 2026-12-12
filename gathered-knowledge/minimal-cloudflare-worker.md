# Minimal Cloudflare Worker for ChatGPT Sites

## What is the Worker's role?

For a server-backed Site, the Cloudflare Worker is the HTTP entry point for the entire web application. It runs in a lightweight V8 isolate on Cloudflare's global network, and incoming requests are passed to its `fetch` handler. It is not a traditional, continuously running Node.js server. The lifetime of a Worker instance is not guaranteed, so durable state must not be stored in memory or global variables.

The hosted Sites Worker environment has 128 MB of memory per isolate. External services can be reached through HTTP-based connections; arbitrary raw TCP connections are unavailable.

## Minimal build output

Sites expects the following JavaScript ES module:

```text
dist/
└── server/
    └── index.js
```

The smallest possible `dist/server/index.js` is:

```js
export default {
  async fetch(request) {
    return new Response("Hello from ChatGPT Sites!");
  },
};
```

The corresponding `.openai/hosting.json` is:

```json
{
  "project_id": "<sites-project-id>"
}
```

A Worker deployment has no `static` field. The manifest describes the deployment type, while the actual executable code lives in `dist/server/index.js`.

## A minimal JSON API

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/api/hello") {
      return Response.json({ message: "Bonjour!" });
    }

    return new Response("Not found", { status: 404 });
  },
};
```

In this model:

1. The request reaches Cloudflare's network.
2. The platform invokes the exported object's `fetch` function.
3. The Worker examines the HTTP method and path.
4. It returns a standard `Response` object.

## TypeScript source

The source can be written in TypeScript, but the build output executed by Sites is JavaScript:

```ts
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/hello") {
      return Response.json({ message: "Bonjour!" });
    }

    return new Response("Not found", { status: 404 });
  },
};
```

The build must turn this into `dist/server/index.js`. TypeScript is therefore a development language and type-checking layer; the Worker's native executable form is a JavaScript ES module.

## Environment bindings

The `fetch` handler receives additional parameters that expose resources supplied by Sites:

```ts
export default {
  async fetch(
    request: Request,
    env: Cloudflare.Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    // For example, env.DB or env.BUCKET can be used when
    // the corresponding bindings are declared in the hosting manifest.
    return Response.json({ ok: true });
  },
};
```

- `request`: the current HTTP request.
- `env`: D1, R2, and other environment bindings.
- `ctx`: the Worker execution context for the current request.

## Full-stack Vinext application

When the Site has both a frontend and backend, individual routes do not need to be implemented manually in the Worker. Vinext generates page and API routing, and the Worker entry point forwards the request to it:

```ts
import handler from "vinext/server/fetch-handler";

export default {
  fetch(
    request: Request,
    env: Cloudflare.Env,
    ctx: ExecutionContext,
  ) {
    return handler.fetch(request, env, ctx);
  },
};
```

A typical source layout is:

```text
app/
├── page.tsx                 # frontend page
└── api/
    └── words/
        └── route.ts         # backend API

worker/
└── index.ts                 # Worker entry point
```

The build typically produces separate client and server output:

```text
dist/
├── client/                  # browser JavaScript, CSS, and images
└── server/
    └── index.js             # Cloudflare Worker
```

The React frontend executes in the browser, but the first page response, server-side rendering, API endpoints, and delivery of client assets are all part of the Worker-backed application.

## Important runtime concepts

### A Worker is not a permanent server

Do not assume that the same isolate will handle the next request. The following is an incorrect persistence pattern:

```js
let savedWords = [];

export default {
  async fetch(request) {
    // This global array can disappear at any time, and multiple requests may share it.
    savedWords.push("bonjour");
    return Response.json(savedWords);
  },
};
```

Use D1 for durable structured data, R2 for files, and HTTP APIs for external services.

### `fetch` is the server entry point

Instead of calling `app.listen(3000)` or `server.listen(...)`, the platform invokes the `fetch` function. The application does not open a port and does not own a continuously running server process.

### It uses web standards

The most important primitives are the browser-familiar `Request`, `Response`, `URL`, and `fetch`. This makes it easier to use the same data formats and HTTP model on both the frontend and backend.

### Node.js compatibility does not make it a traditional Node server

Some Node.js APIs and packages can work through compatibility support, but the runtime model remains Cloudflare Workers. Libraries that depend on long-lived processes, a durable local filesystem, or raw TCP connections do not automatically fit this environment.

### One Worker can be the application's front door

In a full-stack application, the same Worker distinguishes page, asset, and API requests:

```text
GET  /                  → frontend page
GET  /vocabulary       → frontend page
GET  /assets/app.js     → client asset
GET  /api/words         → JSON API
POST /api/progress      → server-side operation
```

## Checklist

- The build creates `dist/server/index.js`.
- `index.js` is an ES module with a default export.
- The exported object has a `fetch` handler.
- `.openai/hosting.json` contains the real `project_id`.
- A Worker build has no `static` field.
- The code does not rely on durable global memory.
- When D1 or R2 is used, binding names match between the manifest and the code.
- External connections use HTTP and do not require raw TCP.
