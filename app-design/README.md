# Application Design Documentation

This directory contains the product decisions, user flows, shared application behavior, technical data design, and future ideas for Vocabulary App 2.0.

## Recommended reading order

1. **[Vocabulary App 2.0: Design Rationale](01-version-2-design-rationale.md)**
   Explains the first version's behavior, the problems discovered through use, and the decisions that define version 2.

2. **[Start Page](02-start-page.md)**
   Introduces the application's entry point, global language selection, and the two primary learning activities.

3. **[Reading Library and Generation Requests](03-reading-library.md)**
   Defines topic selection, available-reading counts, and the per-level generation inventory.

4. **[Reading and Expression Discovery Flow](04-reading-flow.md)**
   Defines generated readings, expression highlighting, saved reading progress, and how selected expressions enter card creation.

5. **[Create Cards Flow](05-create-cards-flow.md)**
   Defines the Preparing queue, oldest-first study cards, difficulty filters, study actions, and the Anki lifecycle.

6. **[Application State and View Restoration](06-application-state.md)**
   Defines the shared persistent state used to restore the Start Page, Reading, and Create Cards views.

7. **[Card Data Model and Background Generation](07-version-2-data-design.md)**
   Defines the D1 card schema, status lifecycle, normalization rules, background AI processing, and stuck-task recovery.

8. **[Next Plans](08-next-plans.md)**
   Preserves possible later additions that are not part of the current committed design.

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
          │           │
          ▼           │
   Reading Flow       │
          └─────┬─────┘
                ▼
        Application State
                │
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
├── 04-reading-flow.md
├── 05-create-cards-flow.md
├── 06-application-state.md
├── 07-version-2-data-design.md
├── 08-next-plans.md
├── _implementation-readiness.md
├── visual/
│   ├── 02-start-page-visual.md
│   └── 03-reading-library-visual.md
└── img/
    ├── generated PNG mockups
    └── html/
        └── editable HTML and CSS mockup sources
```

The Markdown files contain the decisions and behavior. The `img/` directory contains their visual references. Inside it, `html/` is the editable source of the HTML-based mockups; the generated PNG files are the stable previews embedded in the documentation.
