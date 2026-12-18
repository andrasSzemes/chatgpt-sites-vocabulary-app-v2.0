# Reading and Expression Discovery Flow

## Visual mockups

<p align="center">
  <img
    src="img/reading-view-html.png"
    alt="HTML-rendered full reading view"
    width="32%"
  >
  <img
    src="img/reading-level-selector-html.png"
    alt="HTML-rendered full-page language-level selector"
    width="32%"
  >
  <img
    src="img/reading-topic-selector-html.png"
    alt="HTML-rendered full-page topic selector"
    width="32%"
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

## Entry point from the existing interface

The reading flow is available directly from the Start Page through its **Read an article** main action. This is the primary entry point when opening the application.

A **Read an article** button should also appear immediately after **Preparing** in the same row of the Create Cards view. It becomes the main way to discover new expressions instead of requesting automatically selected random cards.

When the Reading flow is opened from the Create Cards view, the current card topic is carried into it. The difficulty level follows these rules:

- if the card filter is a specific CEFR level from `A1` to `C2`, that level is carried into the Reading flow;
- if the card filter is **All available**, the full-page level selector opens first and the learner must choose a specific level before a reading can be generated;
- **All available** is a card-list filter, not a reading-generation difficulty, so it is never passed to the generator as a level.

The topic and level passed from the Create Cards view apply to this entry into the Reading flow. They do not automatically overwrite the separately stored global Reading state.

The action can remain available while study cards are available, but it becomes especially useful when the learner has no more expressions or cards to review.

## Reading length

The reading should:

- be possible to complete in one sitting;
- provide enough material for selecting approximately `5–12` interesting expressions;
- avoid adding an overwhelming number of cards to the queue at once;
- be long enough for **Save for later** to remain meaningful.

### Recommended length by level

| Level | Target word count | Approximate sentence count |
| --- | ---: | ---: |
| A1 | 150–220 | 12–18 |
| A2 | 220–320 | 15–22 |
| B1 | 350–500 | 20–30 |
| B2 | 450–650 | 25–35 |
| C1 | 550–750 | 30–40 |
| C2 | 600–800 | 30–45 |

These are generation targets rather than strict validation limits. The generated text may vary naturally when required by its topic and structure.

### Why word count is the primary target

Sentence length changes with language proficiency:

- A1 uses shorter and structurally simpler sentences;
- B1 can introduce more compound and complex sentences;
- C1–C2 sentences may extend across several visual lines.

The generation instruction should therefore treat word count as the primary constraint and sentence count as guidance:

```text
Target length: 400–500 words
Approximate structure: 5–7 paragraphs
Approximate sentence count: 25–30
Difficulty: B1
Topic: Everyday life
```

The shorter text shown in the visual mockup represents the structure of the view rather than the intended production length. A generated reading can be a short story, personal account, situational description, or informative text. The learner-facing action remains **Read an article** because it is approachable and easy to understand.

## Selecting expressions

The learner can highlight either a single word or a meaningful multiword expression. A selected passage receives the same pale-blue treatment used on Create Cards.

The basic interaction should support:

- selecting text with touch or pencil input;
- seeing the selection immediately;
- tapping an existing highlight to remove it;
- selecting several expressions before finishing the reading.

A small selection count, such as **3 expressions selected**, would make the result of the action clearer before cards are requested.

## Meaning of the reading actions

### Discard article

This abandons the current reading and its selections, then returns to the view from which the Reading flow was opened. Because it is destructive, the application should request confirmation before discarding progress.

### Save for later

This preserves the current reading and all existing highlights, then returns to the Create Cards view.

Saving progress does not add the selected expressions to the generation queue yet. The learner can continue editing the selection when the reading is reopened.

### Create cards

This marks the reading activity as complete and sends every selected expression into the normal card-generation queue. The learner then returns to the Create Cards view.

The selected forms appear immediately as gray **Preparing** chips using the exact highlighted text. When generation completes, the Preparing chip disappears and the completed card becomes eligible for the oldest-first study area. Its canonical expression, AI-assigned difficulty, and current available-card count are shown on the full card.

## Closing with the X button

The **X** button returns to the view from which the Reading flow was opened, but it must not silently lose new highlights.

If nothing has changed since the last save, the view can close immediately. If the reading contains unsaved changes, the application should offer three clear choices:

- save progress and close;
- discard the unsaved changes;
- continue reading.

## Integration with the existing queue

The reading is a new source of expressions, not a separate card system.

```text
Read an article
      │
      ▼
Highlight words and expressions
      │
      ▼
Create cards
      │
      ▼
Gray Preparing chips
      │
      ▼
Oldest eligible completed cards
```

This keeps the learner-facing model simple: readings help discover expressions, while the existing queue remains responsible for turning those expressions into study cards.

## Initial database design

The reading feature initially needs two new tables:

1. `topics`, containing the available reading topics;
2. `readings`, containing generated texts and saved reading progress.

Target languages and difficulty levels do not need separate lookup tables at this stage. They remain enum-like values stored in `TEXT` columns and validated against a documented set of accepted values. SQLite does not provide a dedicated `ENUM` column type, so known fixed sets can be protected with `CHECK` constraints or validated in server code.

### Topics

The `topics` table provides stable identifiers for the values shown in the topic selector.

```sql
CREATE TABLE topics (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE
);
```

Initial topic records could include:

```sql
INSERT INTO topics (id, name) VALUES
  ('everyday-life', 'Everyday life'),
  ('kitchen', 'Kitchen'),
  ('climbing', 'Climbing'),
  ('family', 'Family');
```

Using an ID keeps reading references stable even if a displayed topic name is changed later.

### Readings

Each reading belongs to one topic and records the language and difficulty level for which it was generated. The language and level are stored directly as `TEXT`; no separate `languages` or `difficulty_levels` tables are planned for the initial version.

```sql
CREATE TABLE readings (
  id TEXT PRIMARY KEY NOT NULL,

  topic_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  difficulty_level TEXT NOT NULL
    CHECK (difficulty_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),

  title TEXT NOT NULL,
  text TEXT NOT NULL,

  highlights TEXT NOT NULL DEFAULT '[]'
    CHECK (
      json_valid(highlights)
      AND json_type(highlights) = 'array'
    ),

  status TEXT NOT NULL DEFAULT 'available'
    CHECK (
      status IN ('available', 'current', 'discarded', 'finished')
    ),

  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,

  FOREIGN KEY (topic_id)
    REFERENCES topics(id)
    ON DELETE RESTRICT
);
```

The accepted target-language values should be defined in one application-level enum and validated by the server before insertion. A database `CHECK` constraint can be added later once the supported language list is considered stable.

### Saved highlights

D1 stores JSON in a `TEXT` column rather than in a PostgreSQL-style `JSONB` column. Its built-in SQLite JSON functions can validate, inspect, and update that value. See the [Cloudflare D1 JSON documentation](https://developers.cloudflare.com/d1/sql-api/query-json/).

The complete highlight selection is saved as one JSON array:

```json
[
  {
    "expression": "prendre son temps",
    "start": 86,
    "end": 104
  },
  {
    "expression": "elle hésite",
    "start": 241,
    "end": 252
  }
]
```

For every highlight:

- `expression` preserves the exact selected text;
- `start` is the position of its first character in `readings.text`;
- `end` is the exclusive end position, meaning the first position after the selection.

The application must use one documented offset convention when creating and restoring highlights. The reading text must remain unchanged after highlights have been stored, because editing the text would invalidate their positions. When progress is reopened, the application can also verify that the substring between `start` and `end` still equals `expression`.

Saving progress replaces the complete `highlights` array with the current UI selection. This JSON representation is appropriate while highlights are loaded, edited, and saved together. If the application later needs to query, update, or analyze individual highlights independently, they can be moved into a separate `reading_highlights` table.

### Reading statuses

| Status | Meaning |
| --- | --- |
| `available` | The reading has been generated but has not been started. |
| `current` | The reading is open or has saved progress that can be continued later. |
| `finished` | Reading is complete and its selected expressions have been sent to the normal card queue. |
| `discarded` | The learner abandoned the reading; the row is retained as history but is no longer active. |

The expected lifecycle is:

```text
available ──→ current ──→ finished
    │             │
    └─────────────┴────→ discarded
```

The initial UX allows only one unfinished current reading. For a single-user application, the database can enforce that rule with a partial unique index:

```sql
CREATE UNIQUE INDEX idx_readings_one_current
ON readings(status)
WHERE status = 'current';
```

If the database later stores data for multiple users, the same uniqueness rule must include the user identifier instead of applying globally.

Useful lookup indexes are:

```sql
CREATE INDEX idx_readings_status
ON readings(status);

CREATE INDEX idx_readings_selection
ON readings(
  target_language,
  difficulty_level,
  topic_id,
  status
);
```

### D1 text and row size

D1 allows a maximum of **2,000,000 bytes (2 MB)** for a string, a `BLOB`, or an entire table row. The row limit means that `title`, `text`, `highlights`, and the other fields in one reading row must fit within that combined size; it is not a separate 2 MB allowance for every column. See the current [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

A reading of approximately thirty sentences and its highlight array will normally remain far below this limit. No separate content storage is needed for the planned reading size. The application should still avoid storing unrelated large generated data in the same row and can enforce a much smaller application-level maximum for reading length.

## Recommended initial behavior

The smallest coherent first version would use these rules:

1. **Read an article** becomes the primary way to discover new expressions instead of receiving randomly selected cards.
2. Only one unfinished reading is active at a time.
3. Saving preserves the reading and its highlights for later.
4. Finishing sends all current highlights to the existing expression queue.
5. Discarding requires confirmation.
6. Closing with unsaved changes asks what should happen to them.
7. The primary action reflects the number of selected expressions.

This version covers the complete learner journey without deciding yet how readings are generated, scheduled, or stored.

## Questions to revisit later

- Should the application support more than one saved reading at a time?
- Should a finished reading remain available as history?
- Should the primary action be disabled with no selections, or change to **Finish article**?
- Should the text show a live selection count near the instruction or inside the primary button?
- After finishing, should the Create Cards view reopen at the Expression queue or directly at the current study card?

## Style notes

The HTML and CSS mockups are the source of truth for exact dimensions, colors, typography, spacing, and component placement. The notes below record only the design reasoning and behavior that are not self-explanatory from those files.

### Reading experience

Reading paragraphs remain left-aligned rather than fully justified. Full justification can create uneven gaps between words on tablet and mobile widths, making foreign-language word boundaries and text selection harder to follow. The reading column should target approximately `60–75` characters per line to preserve a comfortable reading rhythm.

Only the reading content scrolls. The selectors, close action, and bottom actions remain visible. A short reading may leave white space above the actions; it should not be stretched merely to fill the screen.

### Selector behavior

The level and topic selectors open as dedicated full-page views rather than dropdowns or modal panels. Choosing an option applies it and returns to the Reading view. Tapping the **X** or the otherwise empty page returns without changing the selection.

The active-versus-muted treatment follows the same principle as the language selector on the Start Page, keeping selection states consistent across the application. The topic list becomes scrollable only when its options no longer fit in the available area.

The Reading and Create Cards flows share the same restrained visual palette: muted `#3F6FAE` for active controls, pale `#CFE0F5` for text highlights, near-white selector surfaces, thin slate-gray borders, and subtle shadows. This visual alignment does not change the accepted Reading layouts or interaction model.

### Language-level composition

The golden ratio guides the size of the overall selection field rather than placing the individual circles directly on golden-ratio points. Direct placement made the options feel too concentrated, while moving smaller circles farther apart made them feel disconnected.

The accepted composition balances open space with a clear relationship between all six levels: the options can breathe without appearing as isolated points or filling the tablet mechanically from edge to edge.
