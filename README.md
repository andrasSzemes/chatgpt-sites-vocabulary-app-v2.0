# Vocabulary App 2.0

Vocabulary App 2.0 is a language-practice application and a hands-on exploration of development with ChatGPT Sites.

## Project goals

- Build a useful application for language and vocabulary practice.
- Learn how applications are developed and deployed with ChatGPT Sites.
- Explore rapid iteration without maintaining a separate hosting stack.
- Keep the development and user experience within the ChatGPT ecosystem where it is useful.

## Version 2 data design

The first version generated some contexts and translations on demand. Because ChatGPT Work processing could take from tens of seconds to several minutes, these operations interrupted the study flow and a stuck task could block the queue.

Version 2 moves AI generation into a periodic background process. Expressions are stored immediately in D1, shown in a visible queue, and converted into complete cards in batches. Each completed card stores one focus expression, its exact position in a dedicated context, the expression translation, and the full-context translation. The learner can continue studying existing cards while future cards are being prepared.

The full reasoning, proposed card lifecycle, first-pass schema, background workflow, and database operations are documented in [Vocabulary App 2.0 data design](app-design/v2-data-design.md).

## Sites runtime

The supported server-side runtime in Sites is Cloudflare Workers. A Worker is a lightweight, isolated JavaScript execution unit built on V8 and activated by incoming requests on Cloudflare's global network.

The server source can be written in TypeScript, but the build compiles it into a JavaScript ES module for the Worker runtime:

```text
TypeScript source
       ↓ build
JavaScript ES module
       ↓ deploy
Cloudflare Worker
```

Static Sites can be deployed as generated HTML, CSS, JavaScript, and assets without a Worker. A Site with server-side behavior, API routes, or full-stack rendering is deployed as a Worker-backed application.

## Technical notes

- [Sites hosting manifest and its variants](gathered-knowledge/sites-hosting-json.md)
- [Minimal Cloudflare Worker for ChatGPT Sites](gathered-knowledge/minimal-cloudflare-worker.md)
- [Cloudflare D1: concepts, SQL, indexes, and migrations](gathered-knowledge/cloudflare-d1.md)
- [Vocabulary App 2.0 data design and background generation plan](app-design/v2-data-design.md)
- [MCP structure: protocol, servers, and tools](gathered-knowledge/mcp/mcp-structure.md)
- [MCP Events structure: subscriptions and delivery](gathered-knowledge/mcp/mcp-events-structure.md)
- [General ChatGPT Work integration architecture](gathered-knowledge/chatgpt-worker-integration.md)
