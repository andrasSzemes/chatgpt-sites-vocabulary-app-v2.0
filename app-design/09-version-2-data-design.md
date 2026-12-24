# Vocabulary App 2.0: Card Data Model and Background Generation

## Purpose

This document defines the card data model and card-specific generation configuration that support Vocabulary App 2.0.

The product decisions behind this model are documented in [Vocabulary App 2.0: Design Rationale](01-version-2-design-rationale.md). The learner-facing behavior is documented in [Create Cards Flow](06-create-cards-flow.md).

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
| Anki state | The accepted terminal state indicating that the card has been saved to Anki. |

Focus offsets are required because the same expression can occur more than once in a context or as part of another word. The expression text alone does not always identify the intended occurrence.

## Deployment and ownership model

Vocabulary App 2.0 is intentionally designed as a single-user application. The initial schema will not include `user_id` columns or prepare its state, card, reading, and background-task records for several independent users.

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

The singleton `application_state` record, the single unfinished reading rule, and the absence of user ownership fields are intentional consequences of this decision. Multi-user support should be treated as a separate future redesign rather than as an implicit compatibility requirement for the initial schema.

## The card as the main entity

The first implementation keeps the card as the main database entity. A queued expression begins as an incomplete card and receives generated fields as it progresses through the lifecycle.

The initial table is intentionally wide. The priority is to capture every value required by the complete workflow before splitting the model into additional tables.

| Field | Purpose |
| --- | --- |
| `id` | Stable application identifier for the card or queued request. |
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
| `worker_task_id` | Correlation identifier for the active Work task; this may be the MCP `eventId`. |
| `worker_started_at` | Time when generation started, used for timeout recovery. |
| `generation_attempts` | Number of generation attempts. |
| `last_generation_error` | Diagnostic information from the latest failed attempt. |
| `target_language` | Language being learned. |
| `translation_language` | Language used for stored translations when configurable. |
| `expression_difficulty` | AI-assigned CEFR level for the expression in context. |
| `topic` | Fixed application topic key shared with readings and application state. |
| `created_at` | Server-defined creation time, also used to derive the one-minute generation grace period. |
| `updated_at` | Last state-change time. |

`topic` uses the same fixed application enum as `readings.topic`, `application_state.reading_topic`, and `application_state.cards_topic`. There is no `topics` lookup table. The server validates the stored key, while application code resolves its display label and any future localization.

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
queued → generating → ready → studying → anki
            │            │         │
            └── retry ───┘         └── regenerate → queued

Any eligible state → discarded
```

| Status | Meaning |
| --- | --- |
| `queued` | The expression exists in D1 but has no completed card yet. A newly created record cannot be claimed during its first minute. |
| `generating` | A background batch has claimed the record. |
| `ready` | Context, offsets, translations, normalized expression, and difficulty have been generated and validated. |
| `studying` | The learner pulled the complete card into the active study area. |
| `anki` | The learner accepted and saved the card to Anki. |
| `discarded` | The card has left the active workflow while its history is preserved. |

`discarded` is a soft terminal state. Physical deletion remains possible for records with no historical value.

## First-pass D1 schema

```sql
CREATE TABLE cards (
  id TEXT PRIMARY KEY NOT NULL,

  expression TEXT NOT NULL,
  source_context TEXT,
  source_focus_start INTEGER,
  source_focus_end INTEGER,
  expression_normalized TEXT,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN (
      'queued',
      'generating',
      'ready',
      'studying',
      'anki',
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
  translation_language TEXT,
  expression_difficulty TEXT
    CHECK (
      expression_difficulty IS NULL
      OR expression_difficulty IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
    ),
  topic TEXT NOT NULL,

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

All card timestamps use the same documented integer unit and `created_at` is assigned by the server. Generation eligibility is derived rather than stored: a queued card becomes eligible when the current server time is at least sixty seconds later than `created_at`.

## AI instructions in source code

Card generation performs a fixed application task, and the initial design does not expect its AI instructions to change frequently. The instruction logic therefore remains in the source code and is versioned through Git together with the Worker implementation.

Storing instructions in D1 could provide more runtime flexibility. It could preserve several prompt versions and allow an instruction to change without a new deployment. These capabilities are not currently required, while they would make the database schema more complex and add another database read to the communication path between the Worker and Work.

For the first implementation, source code and Git history are sufficient as the instruction source of truth. Database-backed instruction management can be reconsidered later if prompts need runtime editing, administrative controls, or experimentation without deployment.

## AI-assigned expression difficulty

The application does not assign difficulty when an expression is first collected. `expression_difficulty` remains `NULL` until card generation has enough context to classify it.

The AI decision can use:

- the selected form;
- the generated context;
- the expression's meaning in that context;
- the canonical `expression_normalized` form.

The result must be `A1`, `A2`, `B1`, `B2`, `C1`, or `C2`. The server validates the value before moving the card to `ready`.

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

Until AI processing completes, `expression_normalized` may be `NULL`. A successful result must populate it before the card becomes `ready`.

## Card generation configuration

Card generation follows the shared [Automatic AI Generation Flow](08-automatic-ai-generation-flow.md). This section defines only the card-specific inputs, outputs, validation, and selected lifecycle options.

| Decision | Card configuration |
| --- | --- |
| Domain table | `cards` |
| Pending state | `queued` |
| Processing state | `generating` |
| Completed state | `ready` |
| Grace period | One minute from the server-defined `created_at` |
| Batch limit | Up to ten cards |
| Item correlation | Card `id` |
| Batch correlation | `worker_task_id`, which may use the MCP `eventId` |

The shared [timeout and retry policy](08-automatic-ai-generation-flow.md#timeout-and-retries) applies to cards. The card interface still needs to define how it surfaces failures and whether it offers manual retry.

### Card creation and grace period

Selecting an expression creates one incomplete `queued` card with its exact expression, bounded source snapshot, source offsets, language, topic, and server-defined timestamps. The generated fields remain `NULL`.

The one-minute grace period and its relationship to reading highlights are defined in [Reading and Expression Discovery Flow](05-reading-flow.md#selecting-expressions). A successful withdrawal physically deletes the still-queued card; otherwise the same row remains throughout generation and later card states.

### Card-specific Work input

Each claimed item sends:

- card `id`;
- exact selected `expression`;
- `source_context` and source offsets;
- target and translation languages;
- topic.

### Card-specific result validation

In addition to the common result checks, the server validates:

- the stored source offsets still identify the exact selected expression;
- the generated context and translations satisfy the schema;
- the generated context slice identified by `focus_start` and `focus_end` equals the returned focus expression;
- `expression_normalized` satisfies the technical string rules;
- `expression_difficulty` is one of `A1` through `C2`;
- the requested language and topic still match the card.

A valid result populates the generated context, focus offsets, translations, normalized expression, AI-assigned difficulty, completion time, and diagnostic metadata. The same row then moves to `ready`.

## Database-backed application operations

These operations require no AI and should remain fast and predictable.

### List study cards with available occurrence counts

Completed cards are displayed directly in oldest-first order. The count shown beside each card's difficulty is calculated from currently available, AI-processed cards that share the same `expression_normalized` in the active language, topic, and difficulty scope. It does not include cards already saved to Anki or discarded cards.

```sql
WITH scoped_cards AS (
  SELECT *
  FROM cards
  WHERE target_language = ?
    AND topic = ?
    AND status IN ('ready', 'studying')
    AND expression_normalized IS NOT NULL
    AND (? = 'all' OR expression_difficulty = ?)
)
SELECT
  scoped_cards.*,
  COUNT(*) OVER (
    PARTITION BY expression_normalized
  ) AS available_occurrences
FROM scoped_cards
ORDER BY created_at ASC, id ASC
LIMIT ?;
```

The count includes the displayed card itself. It is not persisted as application state; accepting, discarding, or regenerating a card changes the result of the next query. `created_at ASC` defines the oldest-first study order, while `id ASC` makes ties deterministic.

### Calculate difficulty-filter counts

Difficulty totals are calculated from current database state rather than persisted in application state.

```sql
SELECT
  expression_difficulty,
  COUNT(DISTINCT expression_normalized) AS available_expression_count
FROM cards
WHERE target_language = ?
  AND topic = ?
  AND status IN ('ready', 'studying')
  AND expression_normalized IS NOT NULL
  AND expression_difficulty IS NOT NULL
GROUP BY expression_difficulty;
```

**All available** counts distinct normalized expressions across every CEFR level for the same language, topic, and completed available-card scope. It should be calculated directly rather than by adding displayed per-level totals, because inconsistent AI classifications in separate rows could otherwise count one expression more than once.

### Remove an early-stage entry

Allowed states are enforced by the query rather than only by the UI:

```sql
DELETE FROM cards
WHERE id = ?
  AND status IN ('queued', 'ready', 'studying');
```

If history must be preserved, the application uses the discard transition instead of physical deletion.

### Pull a ready card into study

The UI does not require the learner to select a ready-expression chip. When the current study list needs another card, the application selects the oldest eligible `ready` record using `created_at ASC, id ASC`, loads the complete card, and changes `ready` to `studying` through a guarded update. Its ID is appended to `cards_actual` so the working list can be restored after reopening the view.

### Regenerate an unsuitable context

Regeneration:

1. returns the card to `queued`;
2. clears context, offsets, translations, and active worker identifiers;
3. preserves the expression, source snapshot, scope, original creation time, history, and attempt count;
4. allows the background processor to claim the card again.

### Mark a card as saved to Anki

Moving a card to `anki` records acceptance. Later iterations may add deck, note ID, model, export time, or synchronization metadata.

### Store a selected expression

The server validates selected offsets against the displayed source, extracts the bounded source snapshot, converts the offsets to positions relative to that snapshot, and inserts a new `queued` card with a server-defined `created_at`. No AI call occurs in the selection request.

### Discard a card

Changing status to `discarded` removes the card from active workflows while retaining history for analytics and debugging.

## Summary

The card model applies the shared durable generation flow to one self-contained row: the selected expression and source snapshot exist before AI processing, the same card receives the validated generated fields, and non-AI study actions remain ordinary database operations.
