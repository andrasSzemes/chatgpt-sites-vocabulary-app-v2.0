# Application Design Documentation

This directory contains the product decisions, user flows, shared application behavior, technical data design, and future ideas for Vocabulary App 2.0.

## Recommended reading order

1. **[Vocabulary App 2.0: Design Rationale](01-version-2-design-rationale.md)**
   Explains the first version's behavior, the problems discovered through use, and the decisions that define version 2.

2. **[Start Page](02-start-page.md)**
   Introduces the application's entry point, global language selection, and the two primary learning activities.

3. **[Reading Library](03-reading-library.md)**
   Defines the fixed topic catalog, topic-level counts, and available-reading selection.

4. **[Reading Generation](04-reading-generation.md)**
   Defines per-level generation requests and the content requirements for generated readings.

5. **[Reading and Expression Discovery Flow](05-reading-flow.md)**
   Defines generated readings, expression highlighting, saved reading progress, and how selected expressions enter card creation.

6. **[Create Cards Flow](06-create-cards-flow.md)**
   Defines the Preparing queue, oldest-first study cards, difficulty filters, study actions, and the Anki lifecycle.

7. **[Application State and View Restoration](07-application-state.md)**
   Defines the shared persistent state used to restore the Start Page, Reading, and Create Cards views.

8. **[Automatic AI Generation Flow](08-automatic-ai-generation-flow.md)**
   Defines the shared incomplete-record, background-processing, validation, timeout, and retry pattern used by AI-generated content.

9. **[Card Data Model and Background Generation](09-version-2-data-design.md)**
   Defines the D1 card schema, status lifecycle, normalization rules, and card-specific generation configuration.

10. **[Next Plans](10-next-plans.md)**
   Preserves possible later additions that are not part of the current committed design.

11. **[All Mockups](11-all-mockups.md)**
   Collects the PNG mockups by feature.

[Implementation Readiness Decisions](_implementation-readiness.md) is a working checklist for unresolved implementation questions and is not part of the numbered reading order.

## Documentation hierarchy

```text
Vocabulary App 2.0: Design Rationale
                │
                ▼
            Start Page
          ┌─────┴─────┐
          ▼           ▼
 Reading Library  Create Cards Flow
       ┌──┴──┐        │
       ▼     ▼        │
  Reading  Reading    │
Generation  Flow      │
       └─────┬────────┘
             │
       ┌─────┴─────┐
       ▼           ▼
Application   Automatic AI
   State       Generation
       └─────┬─────┘
             ▼
       V2 Data Design

Next Plans → possible future changes across all layers

_Implementation Readiness → unresolved implementation questions
```

## Directory structure

```text
app-design/
├── README.md
├── 01-version-2-design-rationale.md
├── 02-start-page.md
├── 03-reading-library.md
├── 04-reading-generation.md
├── 05-reading-flow.md
├── 06-create-cards-flow.md
├── 07-application-state.md
├── 08-automatic-ai-generation-flow.md
├── 09-version-2-data-design.md
├── 10-next-plans.md
├── 11-all-mockups.md
├── _implementation-readiness.md
├── visual/
│   ├── 02-start-page-visual.md
│   ├── 03-reading-library-visual.md
│   └── 04-reading-generation-visual.md
└── img/
    ├── generated PNG mockups
    └── html/
        └── editable HTML and CSS mockup sources
```

The Markdown files contain the decisions and behavior. The `img/` directory contains their visual references. Inside it, `html/` is the editable source of the HTML-based mockups; the generated PNG files are the stable previews embedded in the documentation.
