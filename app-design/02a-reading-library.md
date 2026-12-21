# Reading Library and Generation Requests

## Visual mockups

<p align="center">
  <img
    src="img/reading-manager.png"
    alt="Reading Library topic overview"
    width="32%"
  >
  <img
    src="img/reading-manager-reading-list.png"
    alt="Available readings with multi-level filtering"
    width="32%"
  >
  <img
    src="img/reading-manager-reading-list-empty.png"
    alt="Available readings empty state with a Prepare new readings action"
    width="32%"
  >
</p>

<p align="center">
  <img
    src="img/reading-manager-modal-empty.png"
    alt="Reading inventory without new generation requests"
    width="32%"
  >
  <img
    src="img/reading-manager-modal.png"
    alt="Reading inventory with new generation requests"
    width="32%"
  >
</p>

## Purpose

The Reading Library is the entry point between choosing **Read an article** and opening an individual reading. It always presents the topic overview first, giving the learner control over what happens next:

1. choosing an already generated reading;
2. requesting additional readings for a topic and CEFR level.

The library inherits the globally selected target language from the Start Page, so no additional language selector is shown here.

## Fixed topic catalog

The application uses one fixed catalog of broad language-exam topics. Learners cannot create, rename, or delete these categories from the UI. The catalog is application logic rather than database content, so it requires no `topics` table, seed records, or topic-management workflow.

This fixed structure is intentional. It gives the learner a stable overview of the areas commonly needed for language-exam preparation and makes progress comparable across every supported target language. A topic can show how many readings are ready at each CEFR level and how much material has already been processed without fragmenting that progress across overlapping user-created categories.

The canonical topic keys and display labels are:

| Stored key | Display label |
| --- | --- |
| `personal_identity_and_everyday_life` | Personal Identity and Everyday Life |
| `family_and_relationships` | Family and Relationships |
| `home_and_local_community` | Home and Local Community |
| `education_and_learning` | Education and Learning |
| `work_and_career` | Work and Career |
| `food_cooking_and_eating_out` | Food, Cooking and Eating Out |
| `shopping_and_consumer_choices` | Shopping and Consumer Choices |
| `travel_and_transport` | Travel and Transport |
| `health_and_well_being` | Health and Well-being |
| `free_time_hobbies_and_sport` | Free Time, Hobbies and Sport |
| `culture_arts_and_traditions` | Culture, Arts and Traditions |
| `media_and_communication` | Media and Communication |
| `technology_and_digital_life` | Technology and Digital Life |
| `nature_environment_and_climate` | Nature, Environment and Climate |
| `society_and_public_services` | Society and Public Services |
| `money_and_personal_finance` | Money and Personal Finance |
| `science_and_innovation` | Science and Innovation |
| `current_affairs_and_global_issues` | Current Affairs and Global Issues |

The stored key is shared by readings, cards, generation requests, and application state. Display labels remain a presentation concern and can later be localized without changing stored data.

### Personalized content within a fixed topic

The fixed catalog does not prevent personalized reading content. A future generation request may include an optional focus such as a subject, character, activity, keyword set, or a few guiding sentences. For example, a learner could request a Harry Potter reading within **Culture, Arts and Traditions**, or a massage-focused reading within **Health and Well-being**.

The focus guides the generated title and text but does not create another topic or fragment topic-level progress. Available, finished, and generating counts remain grouped by the fixed topic key and CEFR level.

## Topic overview

Each topic row contains exactly three pieces of information:

- the selectable topic name;
- the number of readings previously completed with `finished` status;
- the current number of readings with `available` status.

The columns appear in this order:

```text
TOPIC   FINISHED   AVAILABLE
```

**FINISHED** is displayed in a lighter gray than **AVAILABLE**. It provides historical progress context, while **AVAILABLE** remains visually stronger because it represents content that can be opened now. The finished count measures completed readings, not language mastery or the number of expressions learned.

Selecting the topic opens its available-reading list. Reading generation is available from the bottom of that modal rather than through a separate control in the topic row.

The explanatory text therefore uses one instruction:

> Select a topic to read an article.

### Default topic order

Topics are ordered by:

1. available-reading count in descending order;
2. topic name in alphabetical order when counts are equal.

The server queries finished and available counts together for the globally selected target language. Each count includes every CEFR level within the topic:

```sql
SELECT
  topic,
  SUM(CASE WHEN status = 'finished' THEN 1 ELSE 0 END) AS finished_count,
  SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_count
FROM readings
WHERE target_language = ?
GROUP BY topic;
```

The application merges those results into the complete fixed catalog, assigns `0` where either count is missing, and then sorts by available count and display label. This ensures that every exam topic remains visible even before its first reading is generated.

Both counts are calculated from current database records. They are never copied into application state because stored counts could become stale as readings are opened, generated, finished, or discarded.

The application queries these counts when the Reading Library is opened. Automatic polling is not required in the initial version because the library is a short-lived navigation view: the learner is expected either to open a topic or return to the previous screen rather than remain on the overview for an extended period. Entering the library again performs a new query and displays the current values.

## Available-reading selection

Selecting a topic opens a modal containing the titles and CEFR levels of its available readings. Choosing one title opens that specific reading without discarding the modal's navigation state. Closing the Reading view with **X** returns to the same available-reading modal for the selected topic.

The modal preserves its active difficulty filters and, when practical, its list scroll position while the reading is open. This is temporary navigation state kept in the client; it does not need to be persisted in D1 or restored after a complete application reload.

The list is ordered from the oldest available reading to the newest. Ties use the reading ID for deterministic ordering:

```sql
ORDER BY created_at ASC, id ASC
```

Six circular controls above the list represent `A1` through `C2`. They follow these filtering rules:

- every level is inactive initially, which means all available readings are shown;
- selecting one level shows readings from that level;
- selecting several levels combines them with OR logic;
- clearing every active level returns to the complete list.

The instruction reads:

> Select one or more difficulty levels if you want to filter the list.

The modal never fills the complete screen. Its top and bottom margins are at least as large as its left and right margins. The topic name, instruction, difficulty filters, list heading, and bottom action remain fixed; only the reading-title list becomes scrollable when its content no longer fits.

A **Prepare new readings** button remains visible at the bottom right of the modal even when readings are already available. It opens the existing per-level generation inventory for the same topic. Reserving this fixed action area may reduce the number of simultaneously visible reading titles by approximately one row, which is preferred over requiring the learner to scroll to reach the generation action.

### No available readings

When a topic has no readings with `available` status, the modal keeps only the **AVAILABLE READINGS** heading and topic name. It does not show the difficulty-level instruction, CEFR filters, **READING** heading, or an empty list.

The remaining content is centered and states:

> No readings are available for this topic yet.

A primary **Prepare new readings** action opens the existing per-level generation inventory for the same topic directly. The learner does not need to close the modal or return to the Library first.

## Per-topic generation inventory

The **Prepare new readings** button at the bottom of the available-reading modal opens a compact generation view for the same topic. The Available Readings view remains underneath it, and closing the generation view returns to that reading list. The topic name appears above a six-column inventory covering `A1` through `C2`.

The inventory contains two data rows:

| Row | Meaning |
| --- | --- |
| **Available** | Generated readings that can currently be opened. |
| **Generating** | Readings already requested and still being prepared. |

The generation controls are not presented as a third table row. One **+** button is aligned below each CEFR column, outside the inventory border. This keeps stored system state visually separate from the learner's new request.

Each press adds one requested reading for that level. The button then shows the accumulated value, for example `+1`, `+2`, or `+3`.

### No new requests

Before a level is incremented:

- every level shows a plain **+**;
- **Clear new requests** is hidden;
- **Generate readings** is visible but disabled.

### New requests selected

As soon as at least one reading has been added:

- the chosen level buttons display their added quantities;
- the reddish **Clear new requests** action becomes visible;
- the primary action becomes enabled and includes the total, for example **Generate 6 readings**.

**Clear new requests** resets only the additions currently being prepared in the modal. It does not cancel readings already shown in the **Generating** row.

Submitting **Generate N readings** stores the requested quantities for the displayed topic and levels. The inventory can then reflect those readings in **Generating** on the next database refresh.

## Generated reading requirements

A generated reading should:

- be possible to complete in one sitting;
- provide enough material for selecting approximately `5–12` interesting expressions;
- avoid adding an overwhelming number of cards to the queue at once;
- be long enough for returning to an automatically saved reading to remain meaningful.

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
Topic: Personal Identity and Everyday Life
```

A generated reading can be a short story, personal account, situational description, or informative text.

## Initial database design

The reading feature initially needs one `readings` table. Target languages, difficulty levels, and topics do not need separate lookup tables. They remain enum-like values stored in `TEXT` columns and validated against shared application-level definitions. SQLite does not provide a dedicated `ENUM` column type, so technical constraints can also be protected with `CHECK` clauses when useful.

### Readings table

Each reading stores the fixed application topic key, target language, and difficulty level for which it was generated. These values are stored directly as `TEXT`; no separate topic, language, or difficulty-level tables are planned.

```sql
CREATE TABLE readings (
  id TEXT PRIMARY KEY NOT NULL,

  topic TEXT NOT NULL,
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
      status IN ('available', 'discarded', 'finished')
    ),

  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT
);
```

The accepted target-language and topic values are defined in shared application-level enums and validated by the server before insertion. Topic display labels are resolved from the fixed catalog in this document; they are not stored in D1.

The `highlights` column stores a JSON array inside D1 `TEXT`. The object structure, offset convention, relationship to queued cards, and item-level update rules are documented with a concrete data example in [Saved highlight persistence](02b-reading-flow.md#saved-highlight-persistence).

### Reading statuses

| Status | Meaning |
| --- | --- |
| `available` | The generated reading remains available to open or resume. Saving highlights does not change this status. |
| `finished` | The learner has completed the reading. Its finalized expressions continue through the card workflow independently. |
| `discarded` | The learner abandoned the reading; the row remains as history but is no longer available for reading. |

The lifecycle is deliberately small:

```text
available ──→ finished
    │
    └───────→ discarded
```

Opening or leaving a reading does not change its status. It stays `available` while the learner reads it, returns later, or saves highlights, and the schema does not limit the database to one active reading.

Useful initial lookup indexes are:

```sql
CREATE INDEX idx_readings_status
ON readings(status);

CREATE INDEX idx_readings_selection
ON readings(
  target_language,
  difficulty_level,
  topic,
  status
);
```

### D1 text and row size

D1 allows a maximum of **2,000,000 bytes (2 MB)** for a string, a `BLOB`, or an entire table row. The row limit means that `title`, `text`, `highlights`, and the other fields in one reading row must fit within that combined size; it is not a separate 2 MB allowance for every column. See the current [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

A planned reading and its highlight array will normally remain far below this limit. No separate content storage is needed for the planned reading sizes. The application should still avoid storing unrelated large generated data in the same row and can enforce a much smaller application-level maximum for reading length.

## Data ownership

This document defines the learner-facing Library behavior, generated-reading requirements, complete `readings` table, and reading statuses. Related details remain in:

- [Reading and Expression Discovery Flow](02b-reading-flow.md) for reading content, actions, saved-highlight JSON, and highlight offsets;
- [Card Data Model and Background Generation](04-version-2-data-design.md) for card creation, `created_at`, guarded queue claims, AI processing, and timeout recovery;
- [Application State and View Restoration](03-application-state.md) for the persisted global and view state.

The HTML and CSS source for all four mockups is [`img/html/reading-manager.html`](img/html/reading-manager.html). The PNG files are generated previews and should not be edited directly.
