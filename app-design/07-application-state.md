# Application State and View Restoration

## Purpose

Selecting a language on the Start Page opens **Choose a topic**. The learner chooses an activity and a topic. The application then restores the matching reading or card state for the selected language.

This is a cross-cutting application concern because restoration affects the Start Page, the reading flow, the card workflow, and the data model. It is therefore documented separately rather than treated as a future idea in `10-next-plans.md`.

## Documentation ownership

| Document | Responsibility |
| --- | --- |
| `07-application-state.md` | Defines the single persisted application-state record, its columns, and how each view restores them. |
| `02-start-page.md` | Describes the global, persistent target-language selection. |
| `04-reading-library.md` | Defines the Reading Library entry view; it never bypasses topic selection by reopening a reading automatically. |
| `05-reading-flow.md` | Describes restoring the last reading level, topic, and active reading. |
| `06-create-cards-flow.md` | Describes restoring the last card topic, level filter, and active card set in the learner-facing Create Cards workflow. |
| `08-automatic-ai-generation-flow.md` | Defines the shared durable background-generation pattern. |
| `09-version-2-data-design.md` | Defines the card schema, AI-assigned difficulty, live counting queries, and card-specific generation configuration. |

The feature-specific documents describe the user experience. This document remains the source of truth for the shared persistence and restoration rules.

## General restoration rules

- The application always starts on the Start Page.
- The target language selected on the Start Page is global and applies to both learning activities.
- Each learning activity preserves its own most recent settings and current work independently.
- **Create cards** opens the topic overview with card counts. Selecting a topic restores the eligible cards for that topic.
- Opening **Read an article** always opens the Reading Library before an individual reading is shown.
- The database stores durable learning state, not incidental visual details such as whether a dropdown was open.
- Restoring a view should return the learner to the same reading or set of active cards, rather than trying to restore an exact pixel or scroll position.

## Global user state

The global user state contains:

- the selected target language.

The saved target language sets the first flag and slogan shown on the Start Page. The four-second preview only updates the highlight and slogan. The application writes `selected_language` when the learner activates a language link.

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

- the last topic selected on **Choose a topic** with **Create cards** active;
- the last selected difficulty levels;
- the ordered identifiers of the cards currently present in the study view.

The difficulty filter saves the selected CEFR levels in `cards_filter`. It starts as an empty list, which shows cards at every level. The server validates that each entry is a distinct value from `A1` through `C2`.

When a card reopens, the example shows only its [focus expression](06-create-cards-flow.md#selecting-expressions). Additional highlights from that example last for the current visit. Each new card created from a selection keeps its own generation state.

## Unified application-state table

The current design uses one `application_state` table rather than separate preference, reading-state, and card-state tables. The application does not currently have enough additional state to justify splitting these responsibilities into separate records.

Each state value receives its own typed column. The design deliberately avoids an unrestricted JSON snapshot: individual columns are easier to validate, update, inspect, query, and migrate in D1.

| Column | Purpose |
| --- | --- |
| `selected_language` | The global target language selected on the Start Page. |
| `reading_level` | The last difficulty selected in the reading view. |
| `reading_topic` | The fixed application topic key last selected in the reading view. |
| `reading_id` | The unfinished reading that should be reopened. |
| `cards_filter` | A JSON array of the last selected CEFR levels. An empty array shows all levels. |
| `cards_topic` | The topic key selected on **Choose a topic** for **Create cards**. |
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

  cards_filter TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(cards_filter) AND json_type(cards_filter) = 'array'),
  cards_topic TEXT,
  cards_actual TEXT NOT NULL DEFAULT '[]',

  FOREIGN KEY (reading_id) REFERENCES readings(id)
) STRICT;
```

The two lists have their own columns. `cards_filter` stores levels such as `["A1", "B1"]`. `cards_actual` stores an ordered list of card IDs:

```json
["card-104", "card-112", "card-119"]
```

`reading_topic` and `cards_topic` store the same stable keys defined by the Reading Library's fixed topic catalog. The server validates both values through the shared application enum. Topic names are display labels resolved in application code, not database records.

The array order preserves the order of the cards in the restored study view. Application code must validate that the stored value is an array of strings and handle IDs that no longer refer to an available card. Because the IDs are inside a TEXT value, D1 cannot enforce a normal foreign key for each array element.

`cards_actual` records which cards appear in the view and in what order. Those cards keep their `ai_completed` status. The app keeps valid IDs in order and skips cards already in the list when it fills empty spots. It picks the oldest eligible cards first, using `created_at ASC, id ASC`.

## Language scope

`selected_language` defines the language scope of every other value in the singleton row. This compact design preserves one current application state, not a separate state history for every language.

When the learner changes the selected language, language-bound references from the previous language must not be restored accidentally. The application should therefore clear `reading_id` and reset `cards_actual` to an empty array. The reading level, reading topic, card filter, and card topic can remain as interface preferences when they are valid for the newly selected language.
