# Reading and Expression Discovery Flow

## Visual mockups

<p align="center">
  <img
    src="img/reading-view-empty-html.png"
    alt="Reading view without selections and with Discard article available"
    width="36%"
  >
  <img
    src="img/reading-view-html.png"
    alt="Reading view with selections and with Finish reading available"
    width="36%"
  >
</p>

## Status and scope

This document describes a proposed user flow for discovering new vocabulary through a longer generated text. It focuses on the learning experience and its integration with the existing card and expression-queue interface.

Technical implementation, AI processing, persistence, and database design are intentionally left for a later design step.

## Why this feature exists

In the previous application, the learner received randomly generated vocabulary cards. This provided new study material, but the application itself decided which expressions the learner would encounter.

The proposed reading flow changes that responsibility. The system still provides fresh language material, but it does so as a longer text. The learner reads the text and decides which unfamiliar, useful, or interesting expressions should become future cards. In other words, the v2 flow replaces system-selected random cards with learner-selected expressions discovered through reading.

The reading is generated for the currently selected:

- target language;
- difficulty level;
- topic.

The target language is inherited from the global application state and is not selected again within the Reading flow.

The learner reads the text and highlights unfamiliar or useful words and expressions. Those selections later enter the existing card-generation queue.

This adds a second, complementary activity to the application:

1. studying completed vocabulary cards;
2. completing a reading and collecting expressions for future cards.

## Entry points

### Through the Reading Library

From the Start Page, the learner selects the **Read an article** main action. This opens the [Reading Library](02a-reading-library.md), where the learner chooses a topic and then selects an available reading.

### Through Create Cards

From the Start Page, the learner selects **Create cards**. In the Create Cards view, a **Read an article** button appears immediately after **Preparing** in the same row. The Reading Library remains the primary entry point, while this button provides a convenient shortcut when **Preparing** is empty or no study cards are currently available.

When **Read an article** is selected from the Create Cards view, the application opens the same available-reading selector used after choosing a topic in the [Reading Library](02a-reading-library.md). The selector opens directly for the topic currently selected in Create Cards, so the learner does not need to choose that topic again.

The action can remain available while study cards are available, but it becomes especially useful when the learner has no more expressions or cards to review.

## Selecting expressions

The learner can highlight either a single word or a meaningful multiword expression. A selection is persisted before it appears as a highlight in the UI.

The basic interaction should support:

- selecting text with touch or pencil input;
- selecting several expressions before finishing the reading;
- seeing every persisted selection as a gray highlight during its one-minute grace period, while it can be deleted;
- seeing the highlight turn blue after one minute and become eligible for background card generation.

### Card table updates

Each selection creates its own card row with `queued` status and server-defined `id` and `created_at` values.

### Reading table updates

Creating the selection atomically appends one highlight object to the reading's currently stored `highlights` array. The server generates a new highlight ID only for this object and stores it in its `id` field. This highlight ID is independent from the `cards` table. The new card row receives its own separate `card_id`. The highlight object stores both identifiers together with the selected expression and its offsets. The server updates the current database value; the client never sends or replaces the complete array.

### UI synchronization

The UI shows the selection only after the server has created both the card row and highlight object. The response returns the separate `highlight_id`, `card_id`, and card `created_at`, which the client stores with the visible selection.

Waiting for this response may introduce a small visible delay. This is accepted for the initial version because every visible highlight is guaranteed to have a persisted card row. The UI does not introduce another color or temporary state for a selection that has not yet been confirmed by the server. This decision can be revisited later if the delay noticeably disrupts the reading experience.

The one-minute threshold is a minimum delay, not a promise that generation starts exactly after sixty seconds. The scheduler may claim the expression on a later run. Server time determines eligibility so client clock differences cannot shorten the grace period.

## Deleting expressions within the grace period

The learner can tap a gray highlight to remove a mistaken selection. A blue highlight is final and can no longer be removed from the Reading view.

### Card table updates

Removing a selection does not change the card's status to `deleted`; it physically removes the card row from the database. The server performs this deletion only if the supplied `card_id` belongs to a card that is still `queued` and still within the one-minute grace period. Otherwise, nothing is deleted. After the grace period, the card remains in the database and can be picked up for background generation.

### Reading table updates

The frontend sends the `reading_id` and `highlight_id`. The server uses the `reading_id` to find the reading and removes only the highlight object whose `id` matches the `highlight_id`.

Because the server removes only the targeted item from the latest stored array, rapid independent interactions cannot overwrite one another with an older snapshot. Client-side serialization is not required.

### UI synchronization

The UI removes the highlight only after the guarded server operation succeeds. If the guard no longer matches, the highlight remains visible. Reopening the Reading view loads the persisted highlights and their corresponding card state from the server.

Leaving the Reading view does not pause the grace period. A gray selection becomes generation-eligible one minute after its server-defined `created_at` unless the learner removes it before that cutoff.

## Meaning of the reading actions

The Reading view has one action in the right-hand action position. Its purpose changes according to whether the reading contains any selections.

### No selections: Discard article

**Discard article** is available only while the reading has no selections. Activating it changes the reading's database status to `discarded` and returns to the view from which the Reading flow was opened. No highlight or card deletion is involved because this action is unavailable as soon as the first selection exists.

### One or more selections: Finish reading

As soon as the reading contains at least one selection, **Finish reading** replaces **Discard article** in the same position. Activating it changes the reading's status to `finished` and returns to the view from which the Reading flow was opened. Expression collection and card generation do not wait for this action: every highlight follows its own grace period and generation lifecycle independently.

Finalized selections appear as gray **Preparing** chips in Create Cards using the exact highlighted text. When generation completes, the Preparing chip disappears and the completed card becomes eligible for the oldest-first study area. Its canonical expression, AI-assigned difficulty, and current available-card count are shown on the full card.

## Integration with the existing queue

The reading is a new source of expressions, not a separate card system.

```text
Read an article
      │
      ▼
Highlight words and expressions
      │
      ▼
Gray highlight: 60-second grace period
      │
      ├── tap while gray → remove highlight and delete queued card
      │
      ▼
Blue highlight: generation eligible
      │
      ▼
Gray Preparing chips
      │
      ▼
Oldest eligible completed cards
```

This keeps the learner-facing model simple: readings help discover expressions, while the existing queue remains responsible for turning those expressions into study cards.

## Saved highlight persistence

D1 stores JSON in a `TEXT` column rather than in a PostgreSQL-style `JSONB` column. Its built-in SQLite JSON functions can validate, inspect, and update that value. See the [Cloudflare D1 JSON documentation](https://developers.cloudflare.com/d1/sql-api/query-json/).

The complete highlight selection is stored as one JSON array, while server operations append or remove individual objects within it:

```json
[
  {
    "id": "highlight-104",
    "card_id": "card-104",
    "expression": "prendre son temps",
    "start": 86,
    "end": 104
  },
  {
    "id": "highlight-105",
    "card_id": "card-105",
    "expression": "elle hésite",
    "start": 241,
    "end": 252
  }
]
```

For every highlight:

- `id` is a server-generated highlight identifier used only to address this object inside the reading's JSON array;
- `card_id` is a separate identifier for the card row created from the selection;
- `expression` preserves the exact selected text;
- `start` is the position of its first character in `readings.text`;
- `end` is the exclusive end position, meaning the first position after the selection.

Timing is not duplicated inside the highlight JSON. The matching card's server-defined `created_at` is the source of truth. A highlight is pending while fewer than sixty seconds have elapsed since that time and final afterward. When the Reading view is loaded, the server returns the matching card status and creation time alongside each highlight so the UI can render the correct state.

The application must use one documented offset convention when creating and restoring highlights. The reading text must remain unchanged after highlights have been stored, because editing the text would invalidate their positions. When progress is reopened, the application can also verify that the substring between `start` and `end` still equals `expression`.

The frontend keeps the server-returned `highlight_id` and `card_id` for every selection and sends both when requesting removal. The server removes the highlight object whose `id` matches the `highlight_id`; it never replaces the array with a potentially stale client snapshot. The separate `card_id` identifies the `queued` card row that must be deleted by the same guarded operation. Generation scheduling does not query this JSON: it uses the card row and its `created_at`. If the application later needs to query, update, or analyze individual highlights independently, they can be moved into a separate `reading_highlights` table.

## Style notes

The HTML and CSS mockups are the source of truth for exact dimensions, colors, typography, spacing, and component placement. The notes below record only the design reasoning and behavior that are not self-explanatory from those files.

### Reading experience

Reading paragraphs remain left-aligned rather than fully justified. Full justification can create uneven gaps between words on tablet and mobile widths, making foreign-language word boundaries and text selection harder to follow. The reading column should target approximately `60–75` characters per line to preserve a comfortable reading rhythm.

Only the reading text scrolls. The title, reading metadata, instruction, close action, and bottom actions remain visible. A short reading may leave white space above the actions; it should not be stretched merely to fill the screen.

The shorter text shown in the visual mockup demonstrates the structure of the view rather than the intended production length.

### Reading metadata

Once a reading is opened, its CEFR level and topic are immutable properties of that reading. The top row therefore displays them as static metadata, for example **B2 · Food, Cooking and Eating Out**, rather than editable selectors. Choosing another level, topic, or title requires returning to the Reading Library.

The Reading and Create Cards flows share the same restrained visual palette: muted `#3F6FAE` for active controls, pale `#CFE0F5` for text highlights, near-white surfaces, thin slate-gray borders, and subtle shadows. This visual alignment does not change the accepted Reading layouts or interaction model.

Highlight color communicates lifecycle state. A newly saved selection uses a restrained gray background while it can still be removed. Once its server-defined one-minute grace period expires, it changes to pale blue to show that the expression is final and eligible for generation. The interface should not use color as the only accessible signal; interaction feedback or a short status label should communicate the same distinction when needed.
