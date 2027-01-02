# Application Design Documentation

This directory contains the product decisions, user flows, shared application behavior, technical data design, and future ideas for Vocabulary App 2.0.

## Recommended reading order

1. **[Vocabulary App 2.0: Design Rationale](01-version2.0-design-rationale.md)**
   Explains the first version's behavior, the problems discovered through use, and the decisions that define version 2.

2. **[Start Page](pages/01-start-page.md)**
   Describes how the app uses the selected target language for both activities. [Start Page navigation](development-decisions/start-page-navigation.md) explains why the app uses React Router and how it handles a refresh.

3. **[Topic Page](pages/02-topic-page.md)**
   Covers activity selection, topic creation and editing, language-specific topic lists, and progress counts.

4. **[Reading Library](pages/03-library-page.md)**
   Covers the reading list, difficulty filters, in-progress readings, and reading statuses.

5. **[Reading and Expression Discovery Flow](pages/04-reading-page.md)**
   Covers sentence translations, expression highlights, and reading actions.

6. **[Card List Flow](pages/05-card-list-page.md)**
   Covers card order, difficulty filters, translations, and card actions.

7. **[Automatic AI Generation Flow](content-generation/01-automatic-ai-generation-flow.md)**
   Defines the shared incomplete-record, background-processing, validation, timeout, and retry pattern used by AI-generated content.

   **[Reading Generation](content-generation/02-reading-generation.md)**
   Defines per-level generation requests and the content requirements for generated readings.

   **[Card Generation](content-generation/03-card-generation.md)** covers highlighting, the 60-second correction period, and when generation can start.

8. **[Card Data Model and Background Generation](02-version2.0-data-design.md)**
   Defines the D1 card schema, status lifecycle, normalization rules, and card-specific generation configuration.

9. **[Next Plans](04-next-plans.md)**
   Preserves possible later additions that are not part of the current committed design.

10. **[All Mockups](05-all-mockups.md)**
   Collects the PNG mockups by feature.

## Documentation hierarchy

```text
Vocabulary App 2.0: Design Rationale
                │
                ▼
            Start Page
                │
                ▼
            Topic Page
          ┌─────┴─────┐
          ▼           ▼
 Reading Library  Card List Flow
          │           │
          ▼           │
     Reading Flow     │
          └─────┬─────┘
                │
                ▼
     Automatic AI Generation
                ├── Reading Generation
                ├── Card Generation
                │
                ▼
          V2 Data Design

Next Plans → possible future changes across all layers
```

## Directory structure

```text
app-specs/
├── README.md
├── 01-version2.0-design-rationale.md
├── 02-version2.0-data-design.md
├── 04-next-plans.md
├── 05-all-mockups.md
├── development-decisions/
│   └── start-page-navigation.md
├── gathered-knowledge/
│   ├── chatgpt-usage-visibility.md
│   ├── chatgpt-worker-integration.md
│   ├── cloudflare-d1.md
│   ├── express-on-chatgpt-sites.md
│   ├── minimal-cloudflare-worker.md
│   ├── sites-hosting-json.md
│   └── mcp/
│       ├── mcp-events-structure.md
│       └── mcp-structure.md
├── pages/
│   ├── 01-start-page.md
│   ├── 02-topic-page.md
│   ├── 03-library-page.md
│   ├── 04-reading-page.md
│   └── 05-card-list-page.md
├── content-generation/
│   ├── 01-automatic-ai-generation-flow.md
│   ├── 02-reading-generation.md
│   └── 03-card-generation.md
└── design/
    ├── 01-start-page-visual.md
    ├── 02-topic-page-visual.md
    ├── 03-reading-library-visual.md
    ├── 04-reading-generation-visual.md
    └── img/
        ├── PNG and GIF previews
        └── html/
            └── editable HTML, CSS, JavaScript, and fonts
```

The [design](design/) directory contains the visual specifications. The [image directory](design/img/) holds the PNG and GIF previews. The [HTML sources and rendering instructions](design/img/html/README.md) describe how to regenerate the PNGs.
