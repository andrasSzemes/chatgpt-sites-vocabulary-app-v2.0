# Create Cards Flow

## Purpose

This document defines the learner-facing Create Cards workflow in Vocabulary App 2.0. It covers how expressions enter the queue, how pending and completed cards are presented, and which actions remain available without waiting for AI.

The reasons for this workflow are documented in [Vocabulary App 2.0: Design Rationale](01-version-2-design-rationale.md). The supporting schema and background processor are documented in [Vocabulary App 2.0: Card Data Model and Background Generation](04-version-2-data-design.md).

## Overview

Create Cards is a database-driven workflow. Selecting an expression stores it immediately. Card generation continues in the background without blocking the current study activity.

```text
Selected expression
        │
        ▼
Preparing
        │ background generation
        ▼
Ready to study
        │
        ▼
Studying
        │
        ▼
Saved to Anki
```

## Restored Create Cards state

Opening Create Cards restores the state defined in [Application State and View Restoration](03-application-state.md):

- `cards_topic`, the last selected topic;
- `cards_filter`, the last selected CEFR filter or `all`;
- `cards_actual`, the ordered IDs of cards currently loaded in the study area.

These values belong to the Create Cards workflow and remain separate from `reading_topic`, `reading_level`, and `reading_id`.

## Sources of new expressions

New cards can originate from two places:

1. an expression highlighted in a generated reading;
2. an expression highlighted inside an existing vocabulary card.

Both sources join the same queue. Neither starts an immediate individual AI request.

## Entry from the Reading flow

Finishing a reading sends every selected expression into the Create Cards queue. The selected forms appear immediately in the pending group using the exact highlighted text.

The Reading flow is specified separately in [Reading and Expression Discovery Flow](02a-reading-flow.md).

## Entry from an existing card

When the learner selects an unfamiliar expression inside a card, the application stores another queued record. The current card remains usable and no blocking generation view opens.

Selection has one purpose in this flow: collecting a new expression. It does not request an immediate translation and does not add another focus expression to the current card.

## Initially empty queue

When no AI-processed expressions are available for the selected topic, the Create Cards view shows a dedicated empty state instead of offering a **+5** expression-generation action:

> **No expressions are available for this topic yet.**
>
> Would you like to read an article and choose expressions to study?

The empty state contains one action:

> **Read an article**

**Read an article** is preferred over **Read a text** or **Start a reading** because it is natural learner-facing English and matches the Start Page.

The action opens the Reading flow with temporary values from Create Cards:

- the global target language;
- `cards_topic` as the reading topic;
- `cards_filter` as the reading level when it contains a concrete `A1`–`C2` value.

`all` is not a valid reading-generation level. If `cards_filter` is `all`, the full-page level selector opens first and the learner must choose one concrete level before a reading can be generated.

These temporary launch values do not overwrite `reading_level`, `reading_topic`, or `reading_id` in the persisted Reading state.

## Visible expression queue

The queue separates unfinished AI work from completed cards:

1. gray **Preparing** chips at the top;
2. blue **Ready to study** chips below them.

The learner can continue using current study cards while the queue changes in the background.

### Visual mockup

![Queue chip UI mockup with the surrounding application de-emphasized](img/queue-chip-ui-mockup.png)

### Compact wireframe

```text
Preparing
[ les maisons ]  [ se souvenait de ]
[ avait besoin de ]

Ready to study
[ maison  3 ]  [ se souvenir de  2 ]
[ avoir besoin de  1 ]
```

## Preparing group

The upper group contains cards that are queued or being generated.

- The chips use a gray or neutral color.
- Each label uses the exact highlighted `expression`.
- A chip wraps closely around its label with consistent horizontal padding.
- No per-chip count is shown.
- Expressions are not grouped because an AI-produced canonical form does not exist yet.
- The group heading and gray treatment communicate the pending state; no per-chip ellipsis or spinner is required.

The chip appears as soon as the database write completes. The learner does not wait for AI normalization.

## Ready to study group

The lower group contains completed cards.

- The chips use the application's primary blue.
- Each label uses `expression_normalized`, the canonical form returned by AI.
- Equivalent observed forms are grouped by `(target_language, expression_normalized)`.
- The displayed count represents the card records or learning history associated with that canonical expression.

For example, cards collected from `les maisons`, `maison`, and `maisons` can contribute to one blue `maison` chip.

## Transition between groups

When background generation completes successfully:

1. the gray chip for the original selected form disappears;
2. `expression_normalized` identifies the destination blue chip;
3. an existing blue chip receives an updated count, or a new blue chip appears;
4. the complete card becomes available for study.

```text
[ les maisons ]
          │ generation completed
          ▼
[ maison  3 ]
```

Any animation should be subtle and must not interrupt the learner or move the page unexpectedly.

## Difficulty filters

The Create Cards view supports these filters:

- `A1`–`C2` for one AI-assigned expression difficulty;
- **All available** for every completed difficulty level.

Each option can show the number of distinct canonical expressions currently available for the selected target language and topic:

```text
All available (38)
A1 (4)
A2 (7)
B1 (12)
B2 (9)
C1 (5)
C2 (1)
```

These totals are queried from current database state rather than persisted as application state. They count distinct `expression_normalized` values among completed, ready cards for the selected scope.

The difficulty-filter count is different from the number on a blue expression chip. The filter shows how many distinct expressions are available at a level. The chip shows the occurrences or card history for one expression.

## Studying a ready card

Selecting a ready expression loads one complete card into the study area and moves it into the studying state.

The learner sees:

- the generated context;
- the highlighted focus expression;
- the stored expression translation;
- the stored context translation.

Revealing either translation is a database-backed UI action and does not start another AI request.

## Available card actions

### Remove an early-stage entry

The learner can remove an unwanted card while it is in an explicitly deletable pre-acceptance state. The server, not only the UI, must enforce which states allow removal.

### Regenerate an unsuitable context

If the generated context is unsuitable, the learner can request regeneration. The card returns to the pending queue while preserving the original expression and its history.

### Save to Anki

Saving a card to Anki records that the learner accepted it and completed the application's main lifecycle.

### Collect another expression

Selecting text inside the current card stores a new pending expression immediately. The current study card remains available.

### Discard a card

The learner can discard a card without physically deleting its history. Discarded cards leave the active workflow but remain available for later analytics or debugging.

## Empty states

If nothing is being generated, the Preparing group can be hidden or show a short message such as **Nothing is being prepared**.

If no completed cards are ready, the Ready to study group can show **No cards are ready yet**. The Preparing group remains visible when work is still in progress.

If neither group contains relevant expressions for the selected scope, the main empty state offers **Read an article** as the way to collect new material.

## Accessibility

Color must not be the only status indicator. Group headings or other status text distinguish Preparing and Ready to study for learners who cannot rely on gray and blue alone.

Counts need accessible labels such as **3 cards for maison** rather than being announced as unexplained numbers.

Touch targets must remain large enough for tablet use even when a visual chip wraps closely around its text.

## Resulting experience

The Create Cards UI is a view over durable workflow state rather than a representation of one running AI request:

- current cards remain usable during generation;
- collected expressions appear immediately;
- completed expressions move into a distinct ready group;
- prior exposure becomes visible through canonical grouping and counts;
- ready cards enter study through an explicit action;
- stored translations appear immediately;
- regeneration returns a card to the visible queue;
- one stuck generation item does not freeze unrelated study activity.
