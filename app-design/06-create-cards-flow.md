# Create Cards Flow

<p align="center">
  <img
    src="img/create-cards-view.png"
    alt="Create Cards view"
    width="32%"
  >
  <img
    src="img/create-cards-filter-selector.png"
    alt="Create Cards difficulty filter with All available and CEFR counts"
    width="32%"
  >
  <img
    src="img/create-cards-topic-selector.png"
    alt="Create Cards topic selector"
    width="32%"
  >
</p>

## Purpose

This document defines the learner-facing Create Cards workflow in Vocabulary App 2.0. It covers how expressions enter the queue, how pending and completed cards are presented, and which actions remain available without waiting for AI.

The reasons for this workflow are documented in [Vocabulary App 2.0: Design Rationale](01-version-2-design-rationale.md). The shared processor behavior is documented in [Automatic AI Generation Flow](08-automatic-ai-generation-flow.md), while the supporting card schema and configuration are documented in [Vocabulary App 2.0: Card Data Model and Background Generation](09-version-2-data-design.md).

## Overview

Create Cards is a database-driven workflow. Selecting an expression stores it immediately. Card generation continues in the background without blocking the current study activity.

```text
Selected expression
        │
        ▼
Preparing
        │ background generation
        ▼
Available card
        │ oldest eligible card first
        ▼
Studying
        │
        ▼
Saved to Anki
```

## Restored Create Cards state

Opening Create Cards reads the persisted Create Cards values from the application's single `application_state` record, as defined in [Application State and View Restoration](07-application-state.md). It restores:

- the selected topic from `cards_topic`;
- the selected difficulty filter from `cards_filter`, containing one CEFR level or `all`;
- the cards present in the learner's study area from `cards_actual`, preserving their stored order.

`cards_topic` uses the same fixed application topic key as the Reading Library and card records. The selector displays the catalog defined in [Reading Library](03-reading-library.md); it does not create or edit topics.

The application uses the IDs in `cards_actual` to load the complete card records required by the study area. This restores the learner's meaningful working position rather than only restoring the visible filters.

These values belong to the Create Cards workflow and remain separate from `reading_topic`, `reading_level`, and `reading_id`.

## Sources of new expressions

New cards can originate from two places:

1. an expression highlighted in a generated reading;
2. an expression highlighted inside an existing vocabulary card.

Both sources join the same queue. Neither starts an immediate individual AI request.

## Entry from the Reading flow

Finishing a reading sends every selected expression into the Create Cards queue. The selected forms appear immediately in the pending group using the exact highlighted text.

The Reading flow is specified separately in [Reading and Expression Discovery Flow](05-reading-flow.md).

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

The visible expression queue contains only unfinished AI work. Completed cards are shown directly in the study area instead of requiring a separate expression-selection step.

The view does not add a separate **Expression queue** heading. **Preparing** labels the unfinished work directly, while **Read an article** appears immediately after it in the same row. The action is not aligned to the far right, leaving the upper-right area visually reserved for the **X** close control.

The learner can continue using current study cards while the queue changes in the background.

### Control styling

The difficulty and topic triggers use the same restrained control language as the cards: a near-white surface, thin slate-gray border, fully rounded shape, subtle shadow, and muted blue chevron. They avoid the heavier gray gradient of a native system dropdown and use `23px` DM Sans so they remain secondary to the study content. **Read an article** uses the same surface, border, radius, and shadow, with a slightly smaller `18px` label and blue icon to preserve its role as a secondary action.

### Compact wireframe

```text
Preparing
[ les maisons ]  [ se souvenait de ]
[ avait besoin de ]

[ translation ] maison  [ A1 ] [ ×3 ]
[ generated context and card actions ]

[ translation ] se souvenir de  [ B1 ] [ ×2 ]
[ generated context and card actions ]
```

## Preparing group

The upper group contains cards that are queued or being generated.

- The chips use a gray or neutral color.
- Each label uses the exact highlighted `expression`.
- A chip wraps closely around its label with consistent horizontal padding.
- No per-chip count is shown.
- Expressions are not grouped because an AI-produced canonical form does not exist yet.
- The group heading and gray treatment communicate the pending state; no per-chip ellipsis or spinner is required.
- The visible Preparing list uses at most three wrapped chip rows.
- If more expressions exist, the final visible row ends with `… +N`, where `N` is the current number of additional Preparing expressions hidden from the compact view.
- The limit is based on the three rendered rows, not on a fixed number of chips. The number of visible expressions can therefore change with label length and available screen width.

The chip appears as soon as the database write completes. The learner does not wait for AI normalization.

## Completed cards and study order

Completed cards appear directly below the Preparing group. There is no separate **Ready to study** chip group and the learner does not need to choose a canonical expression before seeing a card.

The study area follows a deterministic oldest-first order:

1. keep valid cards already stored in `cards_actual` in their saved order so reopening the view preserves the current working position;
2. when the study area is first populated or a place becomes available, select the oldest eligible card by `created_at ASC` and use `id ASC` as the tie-breaker;
3. after a card is accepted, discarded, or returned for regeneration, fill the open place with the next oldest eligible card.

Each card header shows:

- `expression_normalized` as the learner-facing canonical expression;
- `expression_difficulty` immediately to its right;
- a neutral gray count badge immediately after the difficulty.

The badge counts currently available, AI-processed cards with the same `expression_normalized` in the selected language, topic, and difficulty scope. The current card is included. Saving, discarding, or regenerating one of those cards causes the live count to decrease.

For example, cards collected from `les maisons`, `maison`, and `maisons` can all contribute to the count shown beside a `maison` card after AI normalization.

## Transition from Preparing to study

When background generation completes successfully:

1. the gray chip for the original selected form disappears;
2. the complete card becomes eligible for the study area;
3. its position is determined by the oldest-first rule;
4. the occurrence badge for the corresponding normalized expression is recalculated from current database state.

```text
[ les maisons ]
          │ generation completed
          ▼
maison  [ A1 ] [ ×3 ]
[ generated context and card actions ]
```

Any animation should be subtle and must not interrupt the learner or move the page unexpectedly.

## Difficulty filters

The Create Cards view supports these filters:

- `A1`–`C2` for one AI-assigned expression difficulty;
- **All available** for every completed difficulty level.

Each option can show the number of distinct canonical expressions currently available for the selected target language and topic:

```text
All available ×38
A1 ×4
A2 ×7
B1 ×12
B2 ×9
C1 ×5
C2 ×1
```

These totals are queried from current database state rather than persisted as application state. They count distinct `expression_normalized` values among completed cards in `ready` or `studying` state for the selected scope.

The difficulty-filter count is different from the badge on an individual card. The filter shows how many distinct normalized expressions are available at a level. The card badge shows how many currently available cards share that card's normalized expression in the active scope.

Opening the difficulty filter replaces the Create Cards view with a vertically centered full-page selector. The six CEFR levels appear first in a two-column grid, followed by **All available** as a wide option below them. Every option includes its current database-derived count in `×N` format. The **All available** count is plain text beside its label rather than a separate circular badge. Selecting an option, pressing **X**, or tapping outside an option returns to Create Cards.

The topic trigger opens the same full-page topic-selector structure used by the Reading flow. Its layout, spacing, scrolling behavior, and close interaction remain unchanged, while its active state uses the same muted `#3F6FAE` blue as the rest of Create Cards.

Both selector triggers keep their value on one line. If a selected topic name does not fit inside the available width, the visible label is shortened with an ellipsis while the complete topic value remains unchanged.

## Studying available cards

Opening the view loads the current `cards_actual` working set. If no valid working set exists, the application loads the oldest eligible completed cards directly into the study area and moves them into the studying state. No intermediate expression-chip selection is required.

The learner sees:

- the generated context;
- the highlighted focus expression;
- the stored expression translation;
- the stored context translation.

Revealing either translation is a database-backed UI action and does not start another AI request.

When revealed, each translation remains visually attached to the content it explains:

- the expression translation appears directly below the expression heading and uses the same text size as the context;
- the context translation appears inside the context panel below the source context, separated by a thin horizontal line and using the same text size;
- expression and context translations can be revealed independently.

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

If no completed cards are available, the study area can show **No cards are ready yet**. The Preparing group remains visible when work is still in progress.

If neither Preparing expressions nor completed cards exist for the selected scope, the main empty state offers **Read an article** as the way to collect new material.

## Accessibility

The **Preparing** heading identifies unfinished work without relying only on the gray chip color. Completed content is represented as full cards rather than as another color-coded chip state.

Counts need accessible labels such as **3 available cards for maison** rather than being announced as unexplained numbers.

Touch targets must remain large enough for tablet use even when a visual chip wraps closely around its text.

## Resulting experience

The Create Cards UI is a view over durable workflow state rather than a representation of one running AI request:

- current cards remain usable during generation;
- collected expressions appear immediately;
- completed expressions become full study cards without an intermediate selection step;
- the oldest eligible card is presented first;
- repeated available cards become visible through the normalized-expression count on each card;
- stored translations appear immediately;
- regeneration returns a card to the visible queue;
- one stuck generation item does not freeze unrelated study activity.
