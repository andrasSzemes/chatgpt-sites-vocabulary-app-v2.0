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
    alt="Reading Library with multi-level filtering"
    width="32%"
  >
  <img
    src="img/reading-manager-reading-list-empty.png"
    alt="Reading Library empty state with a Prepare new readings action"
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

The Reading Library organizes readings by topic. From the topic overview, the learner can:

1. choose an already generated reading;
2. request additional readings for a topic and CEFR level.

The library inherits the globally selected target language from the Start Page, so no additional language selector is shown here.

## Language-exam topics

The application uses a fixed catalog of broad topics commonly covered in language exams across every supported target language. These categories are defined in application logic and cannot be created, renamed, or deleted from the UI. No `topics` table, seed records, or topic-management workflow is required.

Readings are classified by topic and CEFR level, while progress is summarized by topic. Fixed categories prevent this progress from being fragmented across overlapping user-created categories.

The canonical topic keys and display labels are:

| Display label | Stored key |
| --- | --- |
| Personal Identity and Everyday Life | `personal_identity_and_everyday_life` |
| Family and Relationships | `family_and_relationships` |
| Home and Local Community | `home_and_local_community` |
| Education and Learning | `education_and_learning` |
| Work and Career | `work_and_career` |
| Food, Cooking and Eating Out | `food_cooking_and_eating_out` |
| Shopping and Consumer Choices | `shopping_and_consumer_choices` |
| Travel and Transport | `travel_and_transport` |
| Health and Well-being | `health_and_well_being` |
| Free Time, Hobbies and Sport | `free_time_hobbies_and_sport` |
| Culture, Arts and Traditions | `culture_arts_and_traditions` |
| Media and Communication | `media_and_communication` |
| Technology and Digital Life | `technology_and_digital_life` |
| Nature, Environment and Climate | `nature_environment_and_climate` |
| Society and Public Services | `society_and_public_services` |
| Money and Personal Finance | `money_and_personal_finance` |
| Science and Innovation | `science_and_innovation` |
| Current Affairs and Global Issues | `current_affairs_and_global_issues` |

The stored key is shared by readings, cards, generation requests, and application state. Display labels remain a presentation concern and can later be localized without changing stored data.

### Personalized content within a fixed topic

The fixed catalog does not prevent personalized reading content. A future generation request may include an optional focus such as a subject, character, activity, keyword set, or short guidance. For example, a learner could request a Harry Potter reading within **Culture, Arts and Traditions**, or a massage-focused reading within **Health and Well-being**.

## Topic overview

Each topic row shows:

- the topic name, which opens its available-reading list;
- the number of completed readings with `finished` status;
- the number of readings with `available` status.

The application queries these counts when the Reading Library is opened. The Reading Library does not poll these counts automatically because it is a short-lived navigation view: the learner is expected either to open a topic or return to the previous screen rather than remain on the overview for an extended period. Entering the library again performs a new query and displays the current values.

### Default topic order

Topics are ordered by:

1. available-reading count in descending order;
2. topic name in alphabetical order when counts are equal.

### Topic overview data flow

The topic overview combines the fixed catalog in application code with current reading counts from D1.

The frontend requests these counts for the selected target language. The Worker queries D1 and groups the matching readings by their stored topic key. For each topic, it counts readings with `finished` and `available` status across all CEFR levels.

The Worker returns only the stored topic keys and their counts. Display labels and the complete topic catalog remain frontend responsibilities because they are part of the interface rather than database content.

The frontend iterates through the complete catalog and attaches the returned counts to each topic. If D1 returns no count for a topic, the frontend assigns `0`. It then sorts the completed list by available-reading count in descending order and alphabetically by display label when counts are equal.

This process keeps every language-exam topic visible even when no reading has been generated for it.

## Available-reading selection

Selecting a topic opens a modal containing the titles and CEFR levels of its available readings. Choosing a title preserves the modal's selected topic, active difficulty filters, and scroll position in client state while opening that reading.

Returning from the Reading view triggers a new query for the topic's available readings, after which the preserved navigation state is reapplied. Closing the available-reading modal and returning to the topic overview triggers a new query for the topic counts. These event-based refreshes keep both views current without polling.

### Difficulty filters

Six circular controls above the list represent `A1` through `C2`. They follow these filtering rules:

- every level is inactive initially, which means all available readings are shown;
- selecting one level shows readings from that level;
- selecting several levels combines them with OR logic;
- clearing every active level returns to the complete list.

### In-progress readings

A reading is in progress when it has `available` status and its stored `highlights` array contains at least one selection.

The server returns an `in_progress` boolean with each available-reading list item. The first server-confirmed highlight makes the reading in progress.

The CEFR filters determine which readings are included. Within the filtered results, in-progress readings appear first. Readings in each group are ordered from oldest to newest.

### No available readings

When a topic has no readings with `available` status, the view provides a **Prepare new readings** action that opens the per-level generation inventory for the same topic.

## Per-topic generation inventory

**Prepare new readings** opens the generation inventory for the selected topic. Closing the inventory returns to the available-reading list.

For each CEFR level, the inventory provides:

- the number of readings with `available` status;
- the number of readings with `generating` status;
- a pending quantity for additional readings.

Each **+** action increases the pending quantity for its CEFR level by one. These additions remain temporary until the learner submits the request.

The submission action remains disabled while every pending quantity is `0`. Once at least one reading has been added, the learner can either:

- clear all pending quantities without affecting readings already being generated;
- submit the pending quantities for the displayed topic and CEFR levels.

After submission, the stored requests appear in the `generating` counts when the inventory data is refreshed.

## Generated reading requirements

A generated reading should:

- be possible to complete in one sitting;
- provide enough material for selecting approximately `5–12` interesting expressions.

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

The first implementation uses one `readings` table.

- `topic`, `target_language`, and `difficulty_level` are stored directly in `TEXT` columns. Their allowed values come from shared application-level definitions and are validated by the application, so they do not need separate `topics`, `languages`, or `difficulty_levels` tables.
- SQLite has no dedicated `ENUM` column type. Where database-level validation is useful, `CHECK` clauses enforce the allowed values.

### Readings table

Each row stores the generated content, its sentence-aligned translations, topic, target language, difficulty level, saved highlights, lifecycle status, and timestamps.

```sql
CREATE TABLE readings (
  id TEXT PRIMARY KEY NOT NULL,

  topic TEXT NOT NULL,
  target_language TEXT NOT NULL,
  difficulty_level TEXT NOT NULL
    CHECK (difficulty_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),

  title TEXT NOT NULL,
  text TEXT NOT NULL,

  translations TEXT NOT NULL
    CHECK (
      json_valid(translations)
      AND json_type(translations) = 'array'
    ),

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

The highlight object structure, offset convention, relationship to queued cards, and item-level update rules are documented with a concrete data example in [Saved highlight persistence](02b-reading-flow.md#saved-highlight-persistence).

#### Sentence-aligned translations

The AI generates the translation with the complete reading as context and returns one entry for each source sentence in source order:

```json
[
  {
    "start": 0,
    "end": 82,
    "translation": "The complete translation of the source sentence."
  }
]
```

`start` is the position of the sentence's first character in `readings.text`, and `end` is the exclusive end position. These fields use the same offset convention as highlights. They identify the static sentence segment, so no additional translation ID is required.

Before insertion, the server validates that the offsets are ordered, do not overlap, remain within the reading text, and contain a non-empty translation. The Reading view uses the selected text position to find and display the corresponding sentence translation without another AI request.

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

### D1 text and row size

D1 allows a maximum of **2,000,000 bytes (2 MB)** for a string, a `BLOB`, or an entire table row. The row limit means that `title`, `text`, `translations`, `highlights`, and the other fields in one reading row must fit within that combined size; it is not a separate 2 MB allowance for every column. The planned row size remains far below this limit, so no separate content storage is needed. See the current [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

## Data ownership

This document defines the learner-facing Library behavior, generated-reading requirements, complete `readings` table, and reading statuses. Related details remain in:

- [Reading and Expression Discovery Flow](02b-reading-flow.md) for reading content, actions, saved-highlight JSON, and highlight offsets;
- [Card Data Model and Background Generation](04-version-2-data-design.md) for card creation, `created_at`, guarded queue claims, AI processing, and timeout recovery;
- [Application State and View Restoration](03-application-state.md) for the persisted global and view state.

The HTML and CSS source for all four mockups is [`img/html/reading-manager.html`](img/html/reading-manager.html). The PNG files are generated previews and should not be edited directly.
