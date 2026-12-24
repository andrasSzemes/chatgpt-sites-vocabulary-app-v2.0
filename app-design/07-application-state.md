# Application State and View Restoration

## Purpose

Vocabulary App 2.0 should preserve the meaningful working state of each learning activity in the database. **Create cards** restores its most recent working state, while **Read an article** first opens the Reading Library so the learner can choose a topic rather than being sent directly into the latest reading.

This is a cross-cutting application concern because restoration affects the Start Page, the reading flow, the card workflow, and the data model. It is therefore documented separately rather than treated as a future idea in `10-next-plans.md`.

## Documentation ownership

| Document | Responsibility |
| --- | --- |
| `07-application-state.md` | Defines the single persisted application-state record, its columns, and how each view restores them. |
| `02-start-page.md` | Describes the global, persistent target-language selection. |
| `03-reading-library.md` | Defines the Reading Library entry view; it never bypasses topic selection by reopening a reading automatically. |
| `05-reading-flow.md` | Describes restoring the last reading level, topic, and active reading. |
| `06-create-cards-flow.md` | Describes restoring the last card topic, level filter, and active card set in the learner-facing Create Cards workflow. |
| `08-automatic-ai-generation-flow.md` | Defines the shared durable background-generation pattern. |
| `09-version-2-data-design.md` | Defines the card schema, AI-assigned difficulty, live counting queries, and card-specific generation configuration. |

The feature-specific documents describe the user experience. This document remains the source of truth for the shared persistence and restoration rules.

## General restoration rules

- The application always starts on the Start Page.
- The target language selected on the Start Page is global and applies to both learning activities.
- Each learning activity preserves its own most recent settings and current work independently.
- Opening **Create cards** restores its last meaningful state for the selected language.
- Opening **Read an article** always opens the Reading Library before an individual reading is shown.
- The database stores durable learning state, not incidental visual details such as whether a dropdown was open.
- Restoring a view should return the learner to the same reading or set of active cards, rather than trying to restore an exact pixel or scroll position.

## Global user state

The global user state contains:

- the selected target language.

The saved target language determines the initially active language, its flag, and the localized slogan displayed on the Start Page.

Changing the language updates the global preference. Reading and card state must be restored within that language rather than accidentally reopening work that belongs to another target language.

## Reading state

The reading flow preserves:

- the last selected reading difficulty level;
- the last selected topic;
- the current reading identifier, when an unfinished reading exists.

The reading state only needs to reference the current reading. The reading record already owns its text, status, and saved highlights, so those highlights must not be copied into the reading-state record. When the learner deliberately resumes that reading, its selections are restored from the reading data.

Entering the Reading Library does not automatically open `reading_id`. The reference remains durable so that an unfinished reading can be resumed deliberately, but it does not bypass the topic overview opened from the Start Page.

If the referenced reading has been finished or discarded, it is no longer active. The view can still restore the last selected level and topic, but it should open without an unfinished reading to continue.

## Create Cards state

The card workflow preserves:

- the last selected topic;
- the last used difficulty filter;
- the ordered identifiers of the cards currently present in the study view.

The difficulty filter supports:

- `A1`;
- `A2`;
- `B1`;
- `B2`;
- `C1`;
- `C2`;
- `all` for **All available**.

`all` is a view-filter value, not a CEFR level and not a valid value for a card's `expression_difficulty`. It allows the learner to study every available card without having to remember the level of each expression.

## Unified application-state table

The current design uses one `application_state` table rather than separate preference, reading-state, and card-state tables. The application does not currently have enough additional state to justify splitting these responsibilities into separate records.

Each state value receives its own typed column. The design deliberately avoids an unrestricted JSON snapshot: individual columns are easier to validate, update, inspect, query, and migrate in D1.

| Column | Purpose |
| --- | --- |
| `selected_language` | The global target language selected on the Start Page. |
| `reading_level` | The last difficulty selected in the reading view. |
| `reading_topic` | The fixed application topic key last selected in the reading view. |
| `reading_id` | The unfinished reading that should be reopened. |
| `cards_filter` | The last card difficulty filter: A1–C2 or `all`. |
| `cards_topic` | The fixed application topic key last selected in the card view. |
| `cards_actual` | A JSON array containing the ordered IDs of the cards currently present in the study view. |

For the current single-user application, the table contains one singleton row. A first-pass D1 schema can therefore be:

```sql
CREATE TABLE application_state (
  id INTEGER PRIMARY KEY NOT NULL DEFAULT 1
    CHECK (id = 1),

  selected_language TEXT NOT NULL,

  reading_level TEXT
    CHECK (
      reading_level IS NULL
      OR reading_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
    ),
  reading_topic TEXT,
  reading_id TEXT,

  cards_filter TEXT NOT NULL DEFAULT 'all'
    CHECK (cards_filter IN ('all', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  cards_topic TEXT,
  cards_actual TEXT NOT NULL DEFAULT '[]',

  FOREIGN KEY (reading_id) REFERENCES readings(id)
) STRICT;
```

`cards_actual` is the only intentional JSON value in this table. It is not a flexible container for unrelated UI state; it has one fixed structure: an array of card IDs, for example:

```json
["card-104", "card-112", "card-119"]
```

`reading_topic` and `cards_topic` store the same stable keys defined by the Reading Library's fixed topic catalog. The server validates both values through the shared application enum. Topic names are display labels resolved in application code, not database records.

The array order preserves the order of the cards in the restored study view. Application code must validate that the stored value is an array of strings and handle IDs that no longer refer to an available card. Because the IDs are inside a TEXT value, D1 cannot enforce a normal foreign key for each array element.

`cards_actual` preserves the learner's current working list; it is not a manually selected expression queue. When the array is empty, contains invalid or unavailable IDs, or gains an open place after a card action, the application fills the study view with the oldest eligible completed cards ordered by `created_at ASC, id ASC`. This keeps reopening stable while ensuring that newly filled positions follow one deterministic oldest-first rule.

## Language scope

`selected_language` defines the language scope of every other value in the singleton row. This compact design preserves one current application state, not a separate state history for every language.

When the learner changes the selected language, language-bound references from the previous language must not be restored accidentally. The application should therefore clear `reading_id` and reset `cards_actual` to an empty array. The reading level, reading topic, card filter, and card topic can remain as interface preferences when they are valid for the newly selected language.
