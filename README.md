# Vocabulary App 2.0

Vocabulary App 2.0 is a language-practice application and a hands-on exploration of development with ChatGPT Sites.

## Project goals

- Build a useful application for language and vocabulary practice.
- Learn how applications are developed and deployed with ChatGPT Sites.
- Explore rapid iteration without maintaining a separate hosting stack.
- Keep the development and user experience within the ChatGPT ecosystem where it is useful.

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
- [MCP structure: protocol, servers, and tools](gathered-knowledge/mcp/mcp-structure.md)
- [MCP Events structure: subscriptions and delivery](gathered-knowledge/mcp/mcp-events-structure.md)
- [General ChatGPT Work integration architecture](gathered-knowledge/chatgpt-worker-integration.md)
