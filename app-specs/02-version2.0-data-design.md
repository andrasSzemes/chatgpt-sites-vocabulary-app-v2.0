# Vocabulary App 2.0: Card Data Model and Background Generation

## Purpose

This document defines the card data model and card-specific generation configuration that support Vocabulary App 2.0.

The product decisions behind this model are documented in [Vocabulary App 2.0: Design Rationale](01-version2.0-design-rationale.md). The learner-facing behavior is documented in [Card List Flow](pages/05-card-list-page.md).

The technical objective is to keep study database-driven while AI generation runs asynchronously and recovers safely from delayed or failed Work tasks.

## Terminology

| Term | Meaning in this document |
| --- | --- |
| Expression | The exact word or phrase selected by the learner. |
| Normalized expression | The AI-produced canonical learning form used for card headings and grouping available-card counts. |
| Context | The generated sentence or text containing the target expression. |
| Focus offsets | The start and end positions of the exact expression occurrence inside the context. |
| Card | One expression together with its generated context, offsets, translations, and lifecycle state. A newly queued expression is an incomplete card. |
| Generation queue | Card records waiting for or undergoing background generation. |
| Work | The ChatGPT Work environment that performs AI generation. |
| Anki states | The learner approves the card in the Site. The chat saves it to Anki and reports success to the Site. |

Focus offsets are required because the same expression can occur more than once in a context or as part of another word. The expression text alone does not always identify the intended occurrence.

## Deployment and ownership model

Vocabulary App 2.0 is intentionally designed as a single-user application. The initial schema will not include `user_id` columns or prepare its card, reading, and background-task records for several independent users.

This is a deliberate product and infrastructure decision rather than an accidental limitation. In a clean multi-user design, each learner should preferably connect and operate their own ChatGPT Work subscription so that AI processing, instructions, task history, and usage remain under that learner's control. However, a person who can configure their own Work integration can also deploy this repository as a separate Site using their own resources. A separate deployment gives them substantially more freedom to change the application, prompts, supported languages, topics, and learning flow than a shared instance would.

The project will not provide one centrally operated Work processor for invited users, including close acquaintances. ChatGPT Work usage is quota-sensitive and can be difficult to predict. For example, the owner may deliberately stop using larger Work tasks when only a small part of the weekly allowance remains, while another learner who cannot see that constraint could unintentionally consume the remaining availability. Central processing would therefore make both the owner's access and the application's operating limits dependent on other people's behavior.

D1 alone would make technical preparation for multiple users possible by adding a stable Sites user ID to every user-owned row and filtering all reads and writes by that ID. That preparation is not included because it would add schema, authorization, indexing, migration, and testing complexity without solving Work ownership.

The current [ChatGPT Sites documentation](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) states that each Site database can store up to **10 GB**. Sites hosting for Plus and Pro is currently included without hosting charges through **January 31, 2027**, while storage and usage limits still apply. This arrangement should not be treated as a permanent guarantee. A directly managed database on the [Cloudflare D1 Workers Free plan](https://developers.cloudflare.com/d1/platform/limits/) currently has a **500 MB per-database** limit, so a future Sites model could involve paid hosting, different included capacity, or another reduced free allowance.

The original goal of this project is to use an inexpensive or free personal deployment while remaining inside the ChatGPT and Sites infrastructure. Supporting several users would introduce unpredictable Work usage and uncertain future storage economics without advancing that goal. The repository will therefore favor a reproducible personal setup over a shared hosted service.

The intended distribution model is:

1. keep the application source available in the repository;
2. provide a setup guide for creating a separate Site, D1 database, and Work integration;
3. let each person deploy and modify their own copy;
4. keep every deployment's data, Work quota, prompts, and operating decisions under its owner's control.

## Entity IDs

Every application entity has a permanent UUID v4. D1 stores each UUID in a `TEXT` column using lowercase letters and hyphens, without a prefix. References such as `topic_id` and `card_id` use the same value as the referenced record.

The server calls `crypto.randomUUID()` for each new topic. The client calls it once per [requested reading](content-generation/02-reading-generation.md#submitting-and-retrying-a-request) and once per [selected expression](content-generation/03-card-generation.md). It reuses the same IDs on retries.

## The card as the main entity

The first implementation keeps the card as the main database entity. A queued expression begins as an incomplete card and receives generated fields as it progresses through the lifecycle.

The initial table is intentionally wide. The priority is to capture every value required by the complete workflow before splitting the model into additional tables.

| Field | Purpose |
| --- | --- |
| `id` | The client generates a UUID v4 for each new card. |
| `expression` | Exact word or phrase selected by the learner. |
| `source_context` | Immutable snapshot surrounding the original selection, containing up to 50 words before and 50 words after it. |
| `source_focus_start` | Start offset of the exact selected expression inside `source_context`. |
| `source_focus_end` | Exclusive end offset of the exact selected expression inside `source_context`. |
| `expression_normalized` | AI-produced canonical form used as the card heading and grouping key for available-card counts. |
| `status` | Current position in the card lifecycle. |
| `context` | Generated sentence or text; empty until generation completes. |
| `focus_start` | Start offset of the exact expression occurrence in `context`. |
| `focus_end` | Exclusive end offset of the exact expression occurrence. |
| `expression_translation` | Stored translation of the target expression. |
| `context_translation` | Stored translation of the complete context. |
| `worker_task_id` | The active batch’s UUID v4, sent as the MCP `eventId`. |
| `worker_started_at` | Time when generation started, used for timeout recovery. |
| `generation_attempts` | Number of generation attempts. |
| `last_generation_error` | Diagnostic information from the latest failed attempt. |
| `target_language` | Target language inherited from the source reading or card. |
| `translation_language` | Language of the expression and example translations. The server applies the [shared translation rule](content-generation/01-automatic-ai-generation-flow.md#translation-language) when it creates the card. |
| `expression_difficulty` | AI-assigned CEFR level for the expression in context. |
| `topic_id` | Stable ID of the topic inherited from the source reading or card. |
| `created_at` | Server-defined creation time, also used to derive the one-minute generation grace period. |
| `updated_at` | Last state-change time. |

Create the [`topics` table](pages/02-topic-page.md#topics-table) before `cards` and `readings`. Both tables reference `topics.id` through `topic_id`. Readings copy the topic’s target language when queued. Cards inherit the same language from the source reading or card. The server uses these stored values for generation.

If the UI and Worker use JavaScript string indexes, `focus_start` and `focus_end` must use JavaScript UTF-16 code-unit offsets consistently. The server validates:

```ts
context.slice(focusStart, focusEnd) === expression
```

This prevents ambiguous highlighting and rejects malformed AI results before storage.

## Source context snapshot

The AI processor needs the context in which the learner originally selected an expression. The same written form can represent different meanings, translations, normalized forms, and difficulty levels in different surroundings. Sending only `expression` would force the processor to guess the intended sense before generating the card's dedicated context.

Every collected expression therefore stores a self-contained snapshot rather than a reference to its source reading or card. The extraction rule is identical for every source:

1. preserve the exact selected `expression`;
2. take up to 50 whitespace-delimited words before the selection;
3. take up to 50 whitespace-delimited words after the selection;
4. preserve the original punctuation, whitespace, and paragraph breaks inside the extracted range;
5. store offsets relative to the resulting `source_context`, not relative to the original reading or card.

If fewer than 50 words exist in one direction, the snapshot ends at the beginning or end of the source text. A multiword selection is preserved in full and does not count against either surrounding 50-word allowance.

For this bounded extraction, a word is a non-whitespace text unit. The rule does not attempt linguistic tokenization: forms such as `l'homme` and `est-ce` remain one unit. This definition is deterministic across the supported languages and is sufficient because the goal is to limit context size rather than analyze morphology.

The same rule applies whether the learner selected the expression from a generated reading or from an existing card. The data model does not store a `source_type`, source record ID, or foreign key. Once the snapshot exists, its origin does not affect card generation or the final learning material.

The server validates both source and generated focus positions using JavaScript UTF-16 code-unit offsets:

```ts
sourceContext.slice(sourceFocusStart, sourceFocusEnd) === expression
context.slice(focusStart, focusEnd) === expression
```

### Why the snapshot is duplicated

A reference would avoid repeating source text, but it would make the queued card depend on the continued existence and unchanged content of an older reading or card. That dependency would complicate deletion, archival, retry, export, and later cleanup. The application does not plan to show provenance or use the relationship between a completed card and the earlier text from which its expression was discovered.

The end product is the self-contained card that will eventually be studied in Anki. How the expression entered the queue is not part of that final learning object. Duplicating a bounded source snapshot therefore provides a more useful lifecycle than preserving a normalized source relationship:

- readings and older cards can be deleted independently;
- retrying generation always uses the same semantic input;
- a queued card remains complete enough to process on its own;
- archival and export do not need to traverse older records;
- no dangling references or deletion cascades need to be handled.

The card `id` also acts as the idempotency key for inserting the queued card. A retried network request reuses the same ID, while a later intentional selection creates a new card ID. A separate `source_action_id` is not required.

### Storage impact

A snapshot containing approximately 100 surrounding words will commonly occupy about `0.5–1.5 KB`, depending on word length, language, whitespace, and UTF-8 encoding. At 100,000 cards, the duplicated source text would therefore be roughly `50–150 MB` before general row and database overhead. The source columns are not indexed and do not need to be selected by ordinary card-list queries.

This is a deliberate amount of denormalization. It remains small relative to the current 10 GB Sites database limit and is not expected to become the application's primary storage constraint.

### AI input impact

The bounded snapshot also limits AI input. Approximately 100 words commonly represent about `130–180` model tokens. By comparison, a complete 400–500-word reading may require roughly `650–900` input tokens.

If ten expressions from one reading were processed independently, repeating the full reading could contribute roughly `6,500–9,000` input tokens. Ten bounded snapshots would contribute roughly `1,300–1,800` tokens while still carrying the local meaning of every selection. Sending one complete reading once with several selections could reduce repetition, but it would require source-aware batching and would make queued cards less independent. The fixed snapshot keeps arbitrary cards easy to batch together.

### Retention

The initial implementation retains `source_context`, `source_focus_start`, and `source_focus_end` after generation completes. They remain available for deterministic regeneration and diagnostics.

A later storage policy could clear all three fields together after a card reaches a chosen completed or terminal state. This would recover the duplicated space without affecting the generated card. No such cleanup policy is part of the initial version, so source snapshots are retained by default.

## Card lifecycle

```text
ai_pending → ai_processing → ai_completed → anki_ready → anki_saved
                   │              │
                   └→ ai_failed   └→ regenerate → ai_pending

Any eligible state → discarded
```

| Status | Meaning |
| --- | --- |
| `ai_pending` | The card is waiting for generation. A new card spends its first minute here before it can be picked up. |
| `ai_processing` | A background batch has picked up the card. |
| `ai_completed` | The server has checked and saved the generated card. The card keeps this status while it is shown in the card list. |
| `ai_failed` | Generation failed after three attempts. The card and its last error stay in the database for review. |
| `anki_ready` | The learner approved the card for Anki. It has left the card list and awaits confirmation from the chat. |
| `anki_saved` | Anki confirmed the save and the chat reported it to the Site. |
| `discarded` | The card has left the active workflow while its history is preserved. |

`discarded` is a soft terminal state. Physical deletion remains possible for records with no historical value.

## Timestamps

D1 stores all application timestamps as Unix milliseconds in `INTEGER` columns. The Worker uses `Date.now()` to get the number of milliseconds since 1970-01-01 00:00:00 UTC.

On insert, the Worker sets `created_at` and `updated_at` to the same value. On each update, it sets `updated_at` to the current server time. Optional timestamps stay `NULL` until the corresponding event occurs.

## First-pass D1 schema

```sql
CREATE TABLE cards (
  id TEXT PRIMARY KEY NOT NULL,

  expression TEXT NOT NULL,
  source_context TEXT,
  source_focus_start INTEGER,
  source_focus_end INTEGER,
  expression_normalized TEXT,
  status TEXT NOT NULL DEFAULT 'ai_pending'
    CHECK (status IN (
      'ai_pending',
      'ai_processing',
      'ai_completed',
      'ai_failed',
      'anki_ready',
      'anki_saved',
      'discarded'
    )),

  context TEXT,
  focus_start INTEGER,
  focus_end INTEGER,
  expression_translation TEXT,
  context_translation TEXT,

  worker_task_id TEXT,
  worker_started_at INTEGER,
  generation_attempts INTEGER NOT NULL DEFAULT 0,
  last_generation_error TEXT,

  target_language TEXT NOT NULL,
  translation_language TEXT NOT NULL,
  expression_difficulty TEXT
    CHECK (
      expression_difficulty IS NULL
      OR expression_difficulty IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
    ),
  topic_id TEXT NOT NULL REFERENCES topics(id),

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  CHECK (
    (
      source_context IS NULL
      AND source_focus_start IS NULL
      AND source_focus_end IS NULL
    )
    OR
    (
      source_context IS NOT NULL
      AND source_focus_start IS NOT NULL
      AND source_focus_end IS NOT NULL
      AND source_focus_start >= 0
      AND source_focus_end > source_focus_start
    )
  ),

  CHECK (
    (focus_start IS NULL AND focus_end IS NULL)
    OR
    (
      focus_start IS NOT NULL
      AND focus_end IS NOT NULL
      AND focus_start >= 0
      AND focus_end > focus_start
    )
  )
) STRICT;
```

The source columns are nullable only to leave room for a possible future retention policy that clears completed snapshots. Application code requires and validates all three values whenever a new queued card is created. The initial implementation does not clear them.

The job can pick up an `ai_pending` card when `created_at <= Date.now() - 60_000`.

## AI instructions in source code

Card generation instructions and result validation live in source code tracked by Git. The Worker reads the [title and description](pages/02-topic-page.md#creating-and-editing-topics) from D1 as content inputs for each example.

## AI-assigned expression difficulty

The application does not assign difficulty when an expression is first collected. `expression_difficulty` remains `NULL` until card generation has enough context to classify it.

The AI decision can use:

- the selected form;
- the generated context;
- the expression's meaning in that context;
- the canonical `expression_normalized` form.

The result must be `A1`, `A2`, `B1`, `B2`, `C1`, or `C2`. The server checks the value before moving the card to `ai_completed`.

A card does not inherit the difficulty of the reading or other source from which the expression was selected. An elementary expression selected from a C1 reading still receives its own appropriate CEFR classification.

## Expression normalization

`expression` preserves the exact selected form used for display and context highlighting. `expression_normalized` provides a stable canonical key for grouping related forms, displaying a consistent card heading, and calculating available-card counts.

The AI generation process produces `expression_normalized` according to a documented language-aware rule.

Basic mechanical normalization includes:

- trimming surrounding whitespace;
- collapsing accidental repeated whitespace;
- normalizing Unicode consistently;
- applying language-appropriate case handling where it does not change meaning.

The canonical linguistic form follows these initial rules:

- **Nouns:** store the noun without its article and in singular when a natural singular exists.
- **Plural-only nouns:** preserve the plural when singular would be unnatural or change the meaning.
- **Verbs:** store the infinitive.
- **Pronominal verbs:** preserve the pronominal marker when it belongs to the learned verb.
- **Verb patterns and complements:** preserve a preposition or complement marker when it identifies a meaningful construction.
- **Fixed multiword expressions:** preserve the complete expression. Apply noun and verb rules only when the result remains natural.

Illustrative French examples:

| Observed form | `expression_normalized` | Reason |
| --- | --- | --- |
| `les maisons` | `maison` | Article removed and noun changed to singular. |
| `vacances` | `vacances` | Commonly used as a plural noun in this meaning. |
| `pensait à` | `penser à` | Infinitive with the meaningful preposition preserved. |
| `se souvenait de` | `se souvenir de` | Pronominal form and complement pattern preserved. |
| `avait besoin de` | `avoir besoin de` | Fixed multiword expression preserved. |

For example, `jouer`, `jouer à`, and `jouer de` may remain separate normalized expressions when the complement represents a distinct use worth learning.

The normalized form supports grouping without erasing meaningful distinctions. It never replaces the original `expression`.

Choosing the lemma, identifying a fixed expression, and preserving a meaningful complement are linguistic tasks and belong to the AI processor. The server validates only technical constraints such as type, length, and normalized whitespace.

The server saves `expression_normalized` before setting `ai_completed`. It can be `NULL` while the card is waiting for generation.

## Card generation configuration

Card generation follows the shared [Automatic AI Generation Flow](content-generation/01-automatic-ai-generation-flow.md). This section defines only the card-specific inputs, outputs, validation, and selected lifecycle options.

| Decision | Card configuration |
| --- | --- |
| Domain table | `cards` |
| Grace period | One minute from the server-defined `created_at` |
| Batch limit | Up to ten cards |
| Item correlation | Card `id` |
| Batch correlation | `worker_task_id` holds the MCP `eventId` |

The shared [timeout and retry policy](content-generation/01-automatic-ai-generation-flow.md#timeout-and-retries) applies to cards. The first version keeps `ai_failed` cards and their last errors for review. See [Topic counts](pages/02-topic-page.md#topic-counts) for how the overview handles failures.

### Card creation and grace period

Selecting an expression creates one `ai_pending` card. The new row inherits `topic_id` and target language from the source reading or card. The server stores the exact expression, source snapshot, source offsets, and server-defined timestamps. The generated fields start as `NULL`.

The [selection rules](content-generation/03-card-generation.md#removing-a-selection) apply to both readings and existing cards. Withdrawing a selection deletes the new pending row. Deleting a [completed card](pages/05-card-list-page.md#delete-permanently) is a separate action.

### Card-specific Work input

The Worker sends these fields for each card:

- card `id`;
- exact selected `expression`;
- `source_context` and source offsets;
- target and translation languages;
- `topic_id`, `topic_title`, and optional `topic_description` from the [current topic](content-generation/01-automatic-ai-generation-flow.md#topic-input).

### Card-specific result validation

In addition to the common result checks, the server validates:

- the stored source offsets still identify the exact selected expression;
- the generated context and translations satisfy the schema;
- the generated context slice identified by `focus_start` and `focus_end` equals the returned focus expression;
- `expression_normalized` satisfies the technical string rules;
- `expression_difficulty` is one of `A1` through `C2`;
- the requested language and `topic_id` still match the card.

A valid result fills in the context, focus offsets, translations, normalized expression, and AI-assigned difficulty. The server updates the attempt details and save time, then moves the same row to `ai_completed`.

## Database-backed application operations

These operations require no AI and should remain fast and predictable.

### List study cards with available occurrence counts

The query returns all matching cards, oldest first. The count shown beside each card's difficulty is calculated from currently available, AI-processed cards that share the same `expression_normalized` in the active language, topic, and difficulty scope. The count drops as soon as the learner approves a card for Anki.

```sql
WITH selected_levels AS (
  SELECT value FROM json_each(?)
), scoped_cards AS (
  SELECT *
  FROM cards
  WHERE target_language = ?
    AND topic_id = ?
    AND status = 'ai_completed'
    AND expression_normalized IS NOT NULL
    AND (
      NOT EXISTS (SELECT 1 FROM selected_levels)
      OR expression_difficulty IN (SELECT value FROM selected_levels)
    )
)
SELECT
  scoped_cards.*,
  COUNT(*) OVER (
    PARTITION BY expression_normalized
  ) AS available_occurrences
FROM scoped_cards
ORDER BY created_at ASC, id ASC;
```

Pass the selected levels as a JSON array in the first parameter. An empty array includes every level. The count includes the displayed card and updates after a card is accepted, discarded, or put back into generation. `created_at ASC` orders cards from oldest to newest, and `id ASC` breaks ties.

### Calculate difficulty-filter counts

The server counts each `ai_completed` card once per [difficulty level](pages/05-card-list-page.md#difficulty-filters) for the selected language and topic. Cards that share the same normalized expression count separately. The server calculates these totals from D1 on request.

```sql
SELECT
  expression_difficulty,
  COUNT(*) AS available_card_count
FROM cards
WHERE target_language = ?
  AND topic_id = ?
  AND status = 'ai_completed'
  AND expression_difficulty IS NOT NULL
GROUP BY expression_difficulty;
```

### Remove a selection or delete a completed card

To [withdraw a selection](content-generation/03-card-generation.md#removing-a-selection), bind the new card’s ID and `Date.now() - 60_000` as the cutoff. The strict comparison closes the removal window exactly when generation becomes eligible.

```sql
DELETE FROM cards
WHERE id = ?
  AND status = 'ai_pending'
  AND created_at > ?;
```

If no row matches, the server rejects the removal. For a [reading highlight](pages/04-reading-page.md#saved-highlight-persistence), the transaction must also remove the matching highlight object. Both changes succeed or fail together.

The [trash button in the card list](pages/05-card-list-page.md#delete-permanently) deletes only an `ai_completed` row. The server keeps the corresponding [reading highlight](pages/04-reading-page.md#saved-highlight-persistence) as part of the reading history.

### Regenerate an unsuitable context

**Regenerate** returns the same card to `ai_pending`. The server clears the generated fields and active Work task details, and resets `generation_attempts` to `0`. The card keeps its ID, original expression, source snapshot, language, `topic_id`, and `created_at`. The job can pick it up again with a fresh limit of three attempts.

### Saving cards to Anki

1. **Card list.** When the learner approves a card, the Site changes its status from `ai_completed` to `anki_ready`. The card leaves the review list immediately.
2. **Chat.** When the learner asks to save cards, the chat reads the Site’s `anki_ready` cards through the Sites database tools and saves them to Anki. It calls `mark_cards_as_saved` with `card_ids`, a list of one or more card IDs that Anki has confirmed.

The Site changes only `anki_ready` cards to `anki_saved`. The response lists each ID once. `saved` includes previously confirmed cards. `not_found` lists unknown IDs. `wrong_status` lists each remaining ID with its current status. The chat can repeat a confirmation after a lost response.

If an Anki save fails or its outcome is unknown, the card stays in `anki_ready`. Before retrying, the chat checks Anki for the same card ID. If the note already exists, the chat confirms the save with the Site.

### Store a selected expression

The server checks the selected offsets against the displayed source, extracts the source snapshot, and converts the offsets to positions within it. It then creates an `ai_pending` card with a server-defined `created_at`. AI generation runs separately.

### Discard a card

The `discarded` state preserves card history for review. The trash button uses [physical deletion](pages/05-card-list-page.md#delete-permanently).

## Summary

The card model applies the shared durable generation flow to one self-contained row: the selected expression and source snapshot exist before AI processing, the same card receives the validated generated fields, and non-AI study actions remain ordinary database operations.
