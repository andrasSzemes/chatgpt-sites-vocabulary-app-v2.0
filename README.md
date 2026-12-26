# Vocabulary App 2.0

Vocabulary App 2.0 is a language-practice application and a hands-on exploration of development with ChatGPT Sites.

## Project goals

- Build a useful application for language and vocabulary practice.
- Learn how applications are developed and deployed with ChatGPT Sites.
- Explore rapid iteration without maintaining a separate hosting stack.
- Keep the development and user experience within the ChatGPT ecosystem where it is useful.

## Version 2 design

The first version generated some contexts and translations on demand. Because ChatGPT Work processing could take from tens of seconds to several minutes, these operations interrupted the study flow and a stuck task could block the queue.

Version 2 moves AI generation into a periodic background process. Expressions are stored immediately in D1 and converted into complete cards in batches. Each completed card stores one focus expression, its exact position in a dedicated context, the expression translation, and the full-context translation. The learner can continue studying existing cards while future cards are being prepared.

The design is documented across these layers:

- [Vocabulary App 2.0 design rationale](app-specs/01-version2.0-design-rationale.md) explains the first-version experience and the decisions behind version 2;
- [Topic Page](app-specs/pages/02-topic-page.md) covers activity selection, [topic creation and editing](app-specs/pages/02-topic-page.md#creating-and-editing-topics), and topic counts for readings and cards;
- [Card List flow](app-specs/pages/05-card-list-page.md) covers card order, difficulty filters, and card actions;
- [Card generation](app-specs/content-generation/03-card-generation.md) covers expression selection, removal, and the 60-second wait before generation;
- [Automatic AI generation flow](app-specs/content-generation/01-automatic-ai-generation-flow.md) defines the shared durable background-processing pattern;
- [Card data model and background generation](app-specs/02-version2.0-data-design.md) defines the card schema, lifecycle, queries, and domain-specific generation rules.

### Mockups

<p align="center">
  <img
    src="app-specs/design/img/start-page-home-mockup.gif"
    alt="Seven flags moving in a circle as the highlighted language and slogan change every four seconds"
    width="32%"
  >
  <img
    src="app-specs/design/img/reading-manager.png"
    alt="Choose a topic with Read an article selected"
    width="32%"
  >
  <img
    src="app-specs/design/img/reading-manager-reading-list.png"
    alt="Available readings for one topic"
    width="32%"
  >
</p>

<p align="center">
  <img
    src="app-specs/design/img/reading-view-html.png"
    alt="Article reading and expression discovery view"
    width="32%"
  >
  <img
    src="app-specs/design/img/reading-view-translated-html.png"
    alt="A selected French sentence with its Hungarian translation in a bubble"
    width="32%"
  >
  <img
    src="app-specs/design/img/create-cards-view.png"
    alt="Card list study view"
    width="32%"
  >
</p>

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

In this application, the Cloudflare Worker and ChatGPT Work have separate responsibilities. The Worker is the application backend: it serves API requests, manages the card lifecycle, reads and writes D1, validates data, and remains the source of truth. ChatGPT Work performs the longer-running AI tasks, such as generating contexts and translations, normalizing expressions, and assigning CEFR difficulty levels. The Worker sends a generation task to Work through an MCP Event, and Work returns the result through an MCP tool so the Worker can validate and store it. This keeps AI processing asynchronous and allows the learner to continue using database-backed features while new cards are being prepared.

```text
Site UI
   │ API request
   ▼
Cloudflare Worker ◄────► D1
   │ MCP Event             ▲
   ▼                       │ validated result
ChatGPT Work ── MCP tool ──┘
```

## Technical notes

- [Sites hosting manifest and its variants](gathered-knowledge/sites-hosting-json.md)
- [Minimal Cloudflare Worker for ChatGPT Sites](gathered-knowledge/minimal-cloudflare-worker.md)
- [Cloudflare D1: concepts, SQL, indexes, and migrations](gathered-knowledge/cloudflare-d1.md)
- [Vocabulary App 2.0 design rationale](app-specs/01-version2.0-design-rationale.md)
- [Topic Page](app-specs/pages/02-topic-page.md)
- [Card List flow](app-specs/pages/05-card-list-page.md)
- [Card generation](app-specs/content-generation/03-card-generation.md)
- [Automatic AI generation flow](app-specs/content-generation/01-automatic-ai-generation-flow.md)
- [Card data model and background generation](app-specs/02-version2.0-data-design.md)
- [MCP structure: protocol, servers, and tools](gathered-knowledge/mcp/mcp-structure.md)
- [MCP Events structure: subscriptions and delivery](gathered-knowledge/mcp/mcp-events-structure.md)
- [General ChatGPT Work integration architecture](gathered-knowledge/chatgpt-worker-integration.md)
