# Application Design Documentation

This directory contains the product decisions, user flows, shared application behavior, technical data design, and future ideas for Vocabulary App 2.0.

## Recommended reading order

1. **[Vocabulary App 2.0: Design Rationale](01-version-2-design-rationale.md)**
   Explains the first version's behavior, the problems discovered through use, and the decisions that define version 2.

2. **[Start Page](02-start-page.md)**
   Describes how selecting a target language opens the topic overview.

3. **[Topic Page](03-topic-page.md)**
   Defines the activity switch, topic catalog, row actions, and counts for readings and cards.

4. **[Reading Library](04-reading-library.md)**
   Covers the reading list, difficulty filters, in-progress readings, and reading statuses.

5. **[Reading and Expression Discovery Flow](05-reading-flow.md)**
   Covers reading actions and how the app saves and restores highlights.

6. **[Card List Flow](06-create-cards-flow.md)**
   Covers card order, difficulty filters, translations, and card actions.

7. **[Application State and View Restoration](07-application-state.md)**
   Defines the shared persistent state used to restore the Start Page, Reading, and Card list views.

8. **[Automatic AI Generation Flow](08-automatic-ai-generation-flow.md)**
   Defines the shared incomplete-record, background-processing, validation, timeout, and retry pattern used by AI-generated content.

   **[08a · Reading Generation](08a-reading-generation.md)**
   Defines per-level generation requests and the content requirements for generated readings.

   **[08b · Card Generation](08b-card-generation.md)** covers highlighting, the 60-second correction period, and when generation can start.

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
        ┌───────┴────────┐
        ▼                ▼
   Application     Automatic AI
      State         Generation
        │                ├── 08a Reading Generation
        │                └── 08b Card Generation
        └───────┬────────┘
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
├── 03-topic-page.md
├── 04-reading-library.md
├── 05-reading-flow.md
├── 06-create-cards-flow.md
├── 07-application-state.md
├── 08-automatic-ai-generation-flow.md
├── 08a-reading-generation.md
├── 08b-card-generation.md
├── 09-version-2-data-design.md
├── 10-next-plans.md
├── 11-all-mockups.md
├── _implementation-readiness.md
├── visual/
│   ├── 02-start-page-visual.md
│   ├── 03-topic-page-visual.md
│   ├── 04-reading-library-visual.md
│   └── 08a-reading-generation-visual.md
└── img/
    ├── generated PNG mockups
    └── html/
        └── editable HTML and CSS mockup sources
```

The Markdown files contain the decisions and behavior. The `img/` directory contains their visual references. Inside it, `html/` is the editable source of the HTML-based mockups; the generated PNG files are the stable previews embedded in the documentation.
