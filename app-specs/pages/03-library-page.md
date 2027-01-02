# Reading Library

## Visual mockups

<p align="center">
  <img
    src="../design/img/reading-manager-reading-list.png"
    alt="Reading Library with multi-level filtering"
    width="32%"
  >
  <img
    src="../design/img/reading-manager-reading-list-empty.png"
    alt="Reading Library empty state with a Prepare new readings action"
    width="32%"
  >
</p>

## Available-reading selection

The Reading Library shows the available readings for the topic selected on the [Topic Page](02-topic-page.md). Each row shows a title and its CEFR level. While a reading is open, the client keeps the topic, active filters, and scroll position in memory.

When the learner closes a reading, the app refreshes the list for the same topic and restores the filters and scroll position. **X** on the library page returns to [Choose a topic](02-topic-page.md) with **Read an article** selected.

**Prepare new readings** opens the [generation modal](../content-generation/02-reading-generation.md) over the current list. Closing it preserves the selected topic, filters, and scroll position.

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

When a topic has no readings with `ai_completed` status, the view provides a **Prepare new readings** action for the same topic. The request flow is defined in [Reading Generation](../content-generation/02-reading-generation.md).

## Initial database design

Each reading references a [topic](02-topic-page.md#topics-table) through `readings.topic_id`. When the server queues a reading, it copies `topics.target_language` into `readings.target_language`. The generated title belongs to the individual reading.

The server validates the language when it creates a topic and the CEFR level when it queues a reading. D1 stores both as `TEXT` and enforces the six allowed levels with a `CHECK` constraint.

### Readings table

The server stores the [client-generated reading ID](../content-generation/02-reading-generation.md#submitting-and-retrying-a-request) with the topic ID, target language, and CEFR level. The server fills in the title, text, and sentence translations when generation succeeds. The row also stores generation attempts, highlights, and reading status.

```sql
CREATE TABLE readings (
  id TEXT PRIMARY KEY NOT NULL,

  topic_id TEXT NOT NULL REFERENCES topics(id),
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
  worker_started_at INTEGER,
  generation_attempts INTEGER NOT NULL DEFAULT 0,
  last_generation_error TEXT,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  finished_at INTEGER,

  CHECK (
    status IN ('ai_pending', 'ai_processing', 'ai_failed')
    OR (title IS NOT NULL AND text IS NOT NULL AND translations IS NOT NULL)
  )
);
```

The Worker supplies all reading timestamps in [Unix milliseconds](../02-version2.0-data-design.md#timestamps). It sets `finished_at` when the learner finishes the reading.

The highlight object structure, offset convention, relationship to queued cards, and item-level update rules are documented with a concrete data example in [Saved highlight persistence](04-reading-page.md#saved-highlight-persistence).

#### Sentence-aligned translations

The AI translates each sentence into [the translation language for the reading](../content-generation/01-automatic-ai-generation-flow.md#translation-language) using the full reading as context. It returns one entry per sentence in source order:

```json
[
  {
    "start": 0,
    "end": 52,
    "translation": "Szombat reggel Léa elmegy a környékbeli piacra."
  }
]
```

`start` is the position of the sentence's first character in `readings.text`, and `end` is the exclusive end position. These fields use the same offset convention as highlights. They identify the static sentence segment, so no additional translation ID is required.

Before saving the result, the server checks that the offsets are in order, do not overlap, and stay within the reading text. Each sentence must have a non-empty translation. The Reading view uses the tapped character’s offset to display the [matching sentence translation](04-reading-page.md#translating-a-sentence).

### Reading statuses

| Status | Meaning |
| --- | --- |
| `ai_pending` and `ai_processing` | The reading is waiting to be generated or Work is generating it. |
| `ai_completed` | The reading is available to open or resume. |
| `ai_failed` | Generation failed after three attempts. The server keeps the row for review. |
| `finished` | The learner has completed the reading. All saved selections continue through card generation on their original schedules. |
| `discarded` | The learner abandoned the reading. D1 keeps it as history until the learner [discards its topic](02-topic-page.md#discarding-a-topic). |

Opening, leaving, or highlighting text in an available reading keeps it at `ai_completed`. The learner can finish or discard it from that state. Several readings can be available at the same time.

### D1 text and row size

D1 allows a maximum of **2,000,000 bytes (2 MB)** for a string, a `BLOB`, or an entire table row. The row limit means that `title`, `text`, `translations`, `highlights`, and the other fields in one reading row must fit within that combined size; it is not a separate 2 MB allowance for every column. The planned row size remains far below this limit, so no separate content storage is needed. See the current [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

## Data ownership

This document defines the learner-facing Library behavior, complete `readings` table, and reading statuses. Related details remain in:

- [Topic Page](02-topic-page.md) for language-specific topic lists and topic counts;
- [Reading Generation](../content-generation/02-reading-generation.md) for generation requests and generated-content requirements;
- [Reading and Expression Discovery Flow](04-reading-page.md) for reading content, actions, saved-highlight JSON, and highlight offsets;
- [Automatic AI Generation Flow](../content-generation/01-automatic-ai-generation-flow.md) for incomplete records, guarded queue claims, Work correlation, and timeout recovery;
- [Card Data Model and Background Generation](../02-version2.0-data-design.md) for card-specific fields and generation configuration;
- [Start Page](01-start-page.md) for target language selection.

The HTML and CSS source for both mockups is [`../design/img/html/reading-manager.html`](../design/img/html/reading-manager.html). The PNG files are generated previews and should not be edited directly.
