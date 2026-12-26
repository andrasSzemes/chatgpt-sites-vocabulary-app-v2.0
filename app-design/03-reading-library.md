# Reading Library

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

## Purpose

The Reading Library organizes generated readings by topic and lets the learner choose what to read next. New reading requests are handled separately in [Reading Generation](08a-reading-generation.md).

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

## Topic overview

Each topic row shows:

- the topic name, which opens its available-reading list;
- **Finished** counts readings with `finished` status;
- **Preparing** counts readings with `ai_pending` or `ai_processing` status;
- **Available** counts readings with `ai_completed` status.

The application queries these counts when the Reading Library is opened. The Reading Library does not poll these counts automatically because it is a short-lived navigation view: the learner is expected either to open a topic or return to the previous screen rather than remain on the overview for an extended period. Entering the library again performs a new query and displays the current values.

### Default topic order

Topics are ordered by:

1. available-reading count in descending order;
2. topic name in alphabetical order when counts are equal.

### Topic overview data flow

The topic overview combines the fixed catalog in application code with current reading counts from D1.

The frontend requests the three counts for the selected target language. The Worker groups readings in D1 by topic and calculates each count across all CEFR levels.

The Worker returns only the stored topic keys and their counts. Display labels and the complete topic catalog remain frontend responsibilities because they are part of the interface rather than database content.

The frontend iterates through the complete catalog and attaches the returned counts to each topic. If D1 returns no count for a topic, the frontend assigns `0`. It then sorts the completed list by available-reading count in descending order and alphabetically by display label when counts are equal.

This process keeps every language-exam topic visible even when no reading has been generated for it.

## Available-reading selection

Selecting a topic in **Read an article** opens a full-screen list of available readings. Each row shows a title and its CEFR level. Opening a title saves the selected topic, active filters, and list scroll position in client state.

Returning from a reading refreshes the list and restores the filters and scroll position. The **X** returns to **Choose a topic** and refreshes the topic counts.

**Prepare new readings** opens the [generation modal](08a-reading-generation.md) over the current list. Closing it preserves the selected topic, filters, and scroll position.

### Difficulty filters

The six level buttons show how many readings are available at each level for the selected topic and target language. The counts include in-progress readings and stay the same as the learner filters the list.

- every level is inactive initially, which means all available readings are shown;
- selecting one level shows readings from that level;
- selecting several levels combines them with OR logic;
- clearing every active level returns to the complete list.

### In-progress readings

A reading is in progress when it has `ai_completed` status and its stored `highlights` array contains at least one selection.

The server returns an `in_progress` boolean with each available-reading list item. The first server-confirmed highlight makes the reading in progress.

The CEFR filters determine which readings are included. Within the filtered results, in-progress readings appear first. Readings in each group are ordered from oldest to newest.

### No available readings

When a topic has no readings with `ai_completed` status, the view provides a **Prepare new readings** action for the same topic. The request flow is defined in [Reading Generation](08a-reading-generation.md).

## Initial database design

The first implementation uses one `readings` table.

- `topic`, `target_language`, and `difficulty_level` are stored directly in `TEXT` columns. Their allowed values come from shared application-level definitions and are validated by the application, so they do not need separate `topics`, `languages`, or `difficulty_levels` tables.
- SQLite has no dedicated `ENUM` column type. Where database-level validation is useful, `CHECK` clauses enforce the allowed values.

### Readings table

Each row starts with the topic, target language, and difficulty level. The server fills in the title, text, and sentence translations when generation succeeds. The row also stores generation attempts, highlights, and reading status.

```sql
CREATE TABLE readings (
  id TEXT PRIMARY KEY NOT NULL,

  topic TEXT NOT NULL,
  target_language TEXT NOT NULL,
  difficulty_level TEXT NOT NULL
    CHECK (difficulty_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),

  title TEXT,
  text TEXT,

  translations TEXT
    CHECK (
      translations IS NULL
      OR (json_valid(translations) AND json_type(translations) = 'array')
    ),

  highlights TEXT NOT NULL DEFAULT '[]'
    CHECK (
      json_valid(highlights)
      AND json_type(highlights) = 'array'
    ),

  status TEXT NOT NULL DEFAULT 'ai_pending'
    CHECK (
      status IN ('ai_pending', 'ai_processing', 'ai_completed', 'ai_failed', 'discarded', 'finished')
    ),

  worker_task_id TEXT,
  worker_started_at TEXT,
  generation_attempts INTEGER NOT NULL DEFAULT 0,
  last_generation_error TEXT,

  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,

  CHECK (
    status IN ('ai_pending', 'ai_processing', 'ai_failed')
    OR (title IS NOT NULL AND text IS NOT NULL AND translations IS NOT NULL)
  )
);
```

The highlight object structure, offset convention, relationship to queued cards, and item-level update rules are documented with a concrete data example in [Saved highlight persistence](05-reading-flow.md#saved-highlight-persistence).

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

Before saving the result, the server checks that the offsets are in order, do not overlap, and stay within the reading text. Each sentence must have a non-empty translation. The Reading view uses the selected text position to look up the saved sentence translation.

### Reading statuses

| Status | Meaning |
| --- | --- |
| `ai_pending` and `ai_processing` | The reading is waiting to be generated or Work is generating it. |
| `ai_completed` | The reading is available to open or resume. |
| `ai_failed` | Generation failed after three attempts. The server keeps the row for review. |
| `finished` | The learner has completed the reading. Its finalized expressions continue through the card workflow independently. |
| `discarded` | The learner abandoned the reading; the row remains as history but is no longer available for reading. |

Opening, leaving, or highlighting text in an available reading keeps it at `ai_completed`. The learner can finish or discard it from that state. Several readings can be available at the same time.

### D1 text and row size

D1 allows a maximum of **2,000,000 bytes (2 MB)** for a string, a `BLOB`, or an entire table row. The row limit means that `title`, `text`, `translations`, `highlights`, and the other fields in one reading row must fit within that combined size; it is not a separate 2 MB allowance for every column. The planned row size remains far below this limit, so no separate content storage is needed. See the current [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

## Data ownership

This document defines the learner-facing Library behavior, complete `readings` table, and reading statuses. Related details remain in:

- [Reading Generation](08a-reading-generation.md) for generation requests and generated-content requirements;
- [Reading and Expression Discovery Flow](05-reading-flow.md) for reading content, actions, saved-highlight JSON, and highlight offsets;
- [Automatic AI Generation Flow](08-automatic-ai-generation-flow.md) for incomplete records, guarded queue claims, Work correlation, and timeout recovery;
- [Card Data Model and Background Generation](09-version-2-data-design.md) for card-specific fields and generation configuration;
- [Application State and View Restoration](07-application-state.md) for the persisted global and view state.

The HTML and CSS source for all three mockups is [`img/html/reading-manager.html`](img/html/reading-manager.html). The PNG files are generated previews and should not be edited directly.
