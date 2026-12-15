# Vocabulary App 2.0: Data Design and Background Generation Plan

## Purpose

This document records the reasoning behind the data model and AI-processing workflow planned for Vocabulary App 2.0.

The decisions are driven primarily by the behavior observed in the first version of the application. The goal is not merely to redesign the database. The goal is to make the learning experience remain responsive even when AI generation takes tens of seconds or several minutes.

The central design change is:

> Vocabulary App 2.0 should be database-driven during study. AI generation should happen asynchronously in the background and should not block the learner's current activity.

## Application context

Vocabulary App is a tablet-friendly language-learning application built with ChatGPT Sites. The learner studies vocabulary through cards. Each card presents one target expression inside a natural context, such as a sentence or a short paragraph.

The application uses ChatGPT Work for the AI operations that create learning material. Because AI processing is asynchronous and its completion time is unpredictable, the application also needs durable database state that exists independently of the current UI session and independently of a particular Work execution.

## Terminology

| Term | Meaning in this document |
| --- | --- |
| Expression | The target word or phrase the learner wants to study. |
| Context | The sentence or text containing the target expression. |
| Focus offsets | The start and end positions identifying the exact occurrence of the expression inside the context. |
| Card | One expression together with its own context, offsets, translations, and lifecycle state. |
| Generation queue | Expressions saved in the database while they wait for background card generation. |
| Work | The ChatGPT Work environment that performs the AI generation task. |
| Anki state | The final accepted state indicating that the card has been saved to Anki. |

The focus offsets matter because the same word may occur more than once in a context, or may also occur as part of another word. Storing only the expression text would not always identify which occurrence the learner selected.

## The data model in the first version

The main unit in the previous application was a context containing one highlighted expression. The application stored:

- the context text;
- the highlighted word or expression;
- the start position of the selected occurrence;
- the end position of the selected occurrence.

This structure made rendering a card straightforward. The UI knew exactly which part of the text to highlight even when the same character sequence appeared multiple times.

Cards were loaded as a batch. While reading a card, the learner could select another unfamiliar word. That selection created the basis for another context–highlight–expression structure and eventually another card.

Translations were different. A translation was not durable application data. After the learner selected part of a context, the application requested an AI-generated explanation or translation. The result existed only in the currently displayed card state and disappeared when that UI state disappeared.

## Why the first model was initially reasonable

For a conventional application whose interactions are satisfied entirely from a database, this interaction model would be acceptable:

1. The learner requests an operation.
2. The server performs a fast database query.
3. The UI displays the result almost immediately.

In such a system, generating data only when the user asks for it does not materially interrupt the workflow.

The first version demonstrated that AI-backed operations behave differently. Generating a new context or translation could take approximately 20 seconds, but it could also take several minutes. This changed the problem from a simple data-retrieval problem into an asynchronous workflow problem.

## The first optimization: pre-generated initial cards

The first optimization was to stop generating the initial batch of cards while the learner waited.

Instead, cards were generated in advance and stored in the database. When the application opened, it loaded already completed cards. This made the initial experience feel nearly instantaneous.

This optimization was successful, but it solved only the first load. Creating a new card from an expression selected inside an existing card still required an on-demand AI request.

## The remaining generation problem

During a study session, a learner may find many unfamiliar expressions. In one observed case, approximately ten expressions were selected while reading a group of cards.

Sending those requests to ChatGPT Work did not reliably produce ten independent responses immediately. A response arrived much later and was handled as a batch. Work may decide to combine several pending tasks into one unit, and the application cannot fully control that scheduling decision.

The first version introduced a queue to make sure that requests were eventually processed. This improved reliability, but it did not solve the user-experience problem:

- processing could still take several minutes;
- the learner mainly saw a loading state during that time;
- progress through the cards was interrupted;
- a stuck task could block the rest of the queue;
- after waiting approximately ten minutes for one blocked queue, the design was no longer acceptable.

The important conclusion was that making the queue more reliable was not enough. The study experience itself had to stop depending on immediate queue completion.

## Platform constraint

This project needs the tablet-oriented UI provided by ChatGPT Sites.

For this project, the available mobile and tablet ChatGPT flow did not provide the required embedded UI for a standalone MCP server. The design therefore keeps the application on Sites and continues to use ChatGPT Work for AI processing.

This means the solution cannot simply replace Sites with an MCP server and keep the same tablet experience. The application must instead design around the latency and operational behavior of Work.

## Alternative considered: multiple Work processors

One possible approach was to distribute tasks between several Work chats or dots:

- one processor for translations;
- one processor for new-card generation;
- possibly additional processors for other task categories.

This might improve throughput, but it does not remove the fundamental waiting problem. It also increases the amount of infrastructure whose behavior is only partially observable from the application.

The first Work setup already required several hours of investigation even though it followed the documentation. Restarting the ChatGPT application eventually resolved the issue, but the underlying failure was not easy to diagnose.

For that reason, the second version should not depend on scaling out an opaque part of the system unless it becomes necessary later. The preferred direction is to reduce the number of interactive AI dependencies rather than multiply Work processors.

## Optimization target for version 2

There are two AI-dependent areas to optimize:

1. context and card generation;
2. translation.

Batch processing is one technical option, but the larger question is what learning workflow remains acceptable to the user.

After the learner selects the target language, difficulty, and topic, the proposed solution is to move AI use almost entirely into the background. This reduces flexibility, but it gives the learner a continuous, database-driven study experience.

## Decision 1: store translations with the card

The free-form translation workflow will be removed from the primary experience.

Version 2 assumes that the learner understands most of the context and needs help mainly with the card's target expression. When the card is generated, the system will also generate and store:

- a translation of the target expression;
- a translation of the full context.

The UI will reveal these saved translations when the learner presses a button. No AI request is needed at reveal time.

The following capability is intentionally removed:

> The learner cannot select an arbitrary fragment and request a new, fragment-specific translation during the normal study flow.

This eliminates one complete source of latency and significantly simplifies the application's state model.

An on-demand translation escape hatch could be added again later if full-context translation proves insufficient. Doing so would deliberately reintroduce waiting and would therefore need a separate non-blocking interaction design.

## Decision 2: collect expressions before generating cards

New cards can originate in two ways:

1. expressions selected from a generated reading;
2. expressions selected while reading existing cards.

Neither source should trigger immediate, individual AI generation.

Instead, the application will store the expressions in D1 and display them as a visible generation queue. The UI separates the chips into a gray pending group and a blue ready group. The detailed interaction is described later in this document under **Queue chip UI design**.

### Initially empty queue

When no AI-processed expressions are available for the selected topic, the card view shows a dedicated empty state instead of offering a **+5** expression-generation action:

> **No expressions are available for this topic yet.**
>
> Would you like to read an article and choose expressions to study?

The empty state contains one action:

> **Read an article**

**Read an article** is preferred over **Read a text** or **Start a reading** because it is natural user-facing English and matches the action already used on the Start Page. The underlying generated content can still be a story, personal account, situational description, or informative text rather than a conventional article.

The action opens the existing reading interface as a temporary entry from the card workflow. It passes the parameters currently selected in the card view:

- the global target language;
- `cards_topic` as the temporary reading topic;
- `cards_filter` as the temporary reading level when it contains a concrete A1–C2 value.

`all` is not a valid reading-generation level. If `cards_filter` is `all`, the Reading view must ask the learner to choose a concrete A1–C2 level before generating the reading.

These launch parameters must not overwrite the persisted Reading state. Opening Reading from this empty state does not update `reading_level`, `reading_topic`, or `reading_id` in `application_state`; they remain available for the learner's independent Reading workflow.

### Selection from an existing card

When the learner selects an unfamiliar expression in a card, the application stores another queued record. It does not start a dedicated AI call immediately.

### Background generation

A recurring background process periodically claims queued expressions and sends them to Work in a batch. When a result is available, the generated card data is stored in D1 and the UI shows that the card is ready.

The learner can then pull a ready card into the active study area through an explicit UI action.

## Why the visible queue improves the experience

The visible queue changes waiting into collection and planning.

The learner can continue reading existing cards while the system works in the background. At the same time, the UI shows:

- which expressions have been collected;
- which expressions are waiting for generation;
- which are currently being generated;
- which generated cards are ready;
- whether an expression has appeared in the learner's history before;
- how many cards already exist or are planned for that expression.

An occurrence count is valuable because seeing an expression again may indicate that the learner previously studied it and later forgot it. Repetition is therefore not automatically an error. It should be visible information that helps the learner decide whether another card is useful.

The upper pending group shows gray chips for expressions that are queued or being generated. These chips display the exact highlighted `expression`, because no AI-produced canonical form exists yet. They do not show occurrence counts and are not grouped together.

The lower ready group shows blue chips for completed cards. Its label and occurrence count use the pair `(target_language, expression_normalized)` as their stable grouping key. Cards containing different observed forms of the same canonical expression can therefore appear as one understandable chip with one combined count. The exact observed `expression` remains available inside each individual card and context.

When generation completes, the gray source chip disappears from the pending group. The corresponding blue canonical chip is created or its count is increased in the ready group. This transition must not delay the initial database write or block study while the application waits for AI normalization.

## Simplified selection model

Selection remains available, initially with pencil input on the tablet, but its purpose becomes narrower:

- selection adds an expression to the generation queue;
- selection does not request an immediate translation;
- selection does not add several focus expressions to one card.

Each card has one focus expression and one context generated specifically for that expression.

This is a deliberate change in learning behavior. Version 1 could reuse one context for several selected expressions. Version 2 accepts that each expression receives its own purpose-built context in exchange for a simpler and more predictable model.

## The card remains the main entity

The first implementation should keep the card as the main database entity.

The initial table may be relatively wide. That is acceptable for the first iteration because the immediate priority is to capture all data required by the workflow. Normalization and removal of duplication can follow after the complete lifecycle is understood in running code.

The card needs the following information:

| Field | Purpose |
| --- | --- |
| `id` | Stable application identifier for the card or queued card request. |
| `expression` | The exact word or phrase shown to the learner. |
| `expression_normalized` | The AI-produced canonical learning form used as the queue-chip label and grouping key: normally a noun without its article and in singular, a verb in the infinitive, or a complete fixed expression or verb pattern when its additional words carry meaning. It may be temporarily empty until background AI processing begins. |
| `status` | Current position in the card lifecycle. |
| `context` | Generated sentence or text; empty until generation completes. |
| `focus_start` | Start offset of the exact expression occurrence in `context`. |
| `focus_end` | End offset of the exact expression occurrence in `context`. |
| `expression_translation` | Stored translation of the target expression. |
| `context_translation` | Stored translation of the complete context. |
| `worker_task_id` | Correlation identifier for the active Work task; this may be the MCP `eventId`. |
| `worker_started_at` | Time when generation started, used to identify stuck work. |
| `generation_attempts` | Number of times generation has been attempted. |
| `last_generation_error` | Diagnostic information for the last failed attempt. |
| `target_language` | Language being learned. |
| `translation_language` | Language used for stored translations when this is configurable. |
| `expression_difficulty` | AI-assigned CEFR level of the expression in its generated context; empty until generation completes. |
| `topic` | Requested subject area. |
| `ai_instruction_id` | Versioned AI instruction used to generate the card. |
| `created_at` | Creation time. |
| `updated_at` | Last state-change time. |

If the UI and Worker use JavaScript string indexes, `focus_start` and `focus_end` should consistently use JavaScript UTF-16 code-unit offsets. The application must validate that:

```ts
context.slice(focusStart, focusEnd) === expression
```

This prevents ambiguous highlighting and detects malformed AI results before they are stored.

## Proposed card lifecycle

The original state names can be expressed more explicitly as:

```text
queued → generating → ready → studying → anki
            │            │         │
            └── retry ───┘         └── regenerate → queued

Any eligible state → discarded
```

| Status | Meaning |
| --- | --- |
| `queued` | The expression exists in D1 but has no completed card yet. |
| `generating` | A background batch has claimed the record. |
| `ready` | Context, offsets, and translations have been generated and validated. |
| `studying` | The learner pulled the complete card into the active study area. |
| `anki` | The learner accepted and saved the card to Anki. |
| `discarded` | The learner no longer wants this particular card in the active workflow. |

`discarded` is useful as a soft terminal state because it preserves history without presenting the card again. Physical deletion can still be allowed for records that have no historical value.

## First-pass D1 schema

This schema expresses the design without prematurely splitting the card into many tables:

```sql
CREATE TABLE ai_instructions (
  id TEXT PRIMARY KEY NOT NULL,
  purpose TEXT NOT NULL,
  version INTEGER NOT NULL,
  instruction_text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (purpose, version)
) STRICT;

CREATE TABLE cards (
  id TEXT PRIMARY KEY NOT NULL,

  expression TEXT NOT NULL,
  expression_normalized TEXT, -- AI-produced canonical grouping and learning form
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
  ai_instruction_id TEXT,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (ai_instruction_id) REFERENCES ai_instructions(id),
  CHECK (
    (focus_start IS NULL AND focus_end IS NULL)
    OR
    (focus_start >= 0 AND focus_end > focus_start)
  )
) STRICT;
```

The AI instruction is stored as a versioned companion entity rather than duplicating a potentially long instruction on every card. The card records which instruction version produced it. The card remains the primary application entity.

## AI-assigned expression difficulty

The application does not assign a card's difficulty when the expression is first collected. At that point the card record keeps `expression_difficulty` as `NULL`.

The card-generation AI assigns the CEFR level after it has enough information to evaluate the expression in context. Its decision can use:

- the selected form;
- the generated context;
- the expression's meaning in that context;
- the canonical `expression_normalized` form.

The result must be one of `A1`, `A2`, `B1`, `B2`, `C1`, or `C2`. The server validates the returned value before storing it in `expression_difficulty` and moving the card to `ready`.

The card does not inherit the difficulty of the reading or other source from which the expression was selected. An elementary expression selected from a C1 reading should still receive its own appropriate CEFR classification.

## Initial indexes

The expected operations suggest these starting indexes:

```sql
CREATE INDEX idx_cards_generation_queue
  ON cards(status, worker_started_at, created_at);

CREATE INDEX idx_cards_scope_expression
  ON cards(
    target_language,
    expression_difficulty,
    topic,
    expression_normalized
  );

CREATE INDEX idx_cards_expression_history
  ON cards(target_language, expression_normalized, status);

CREATE INDEX idx_cards_worker_task
  ON cards(worker_task_id);
```

These are initial hypotheses, not permanent requirements. Query plans and D1 `rows_read` metadata should be checked after the real access patterns exist.

No unique constraint should prevent repeated expressions. Repeated cards for one expression are an intentional part of the learning model.

## Expression normalization

Occurrence counts and queue chips need a stable grouping key. The `expression` column preserves the exact form shown or selected in the learning material. The `expression_normalized` column stores a canonical learning form that allows different inflected occurrences of the same expression to be grouped together and displayed under one understandable label.

The AI generation process is responsible for producing this value according to one documented, language-aware rule.

Basic mechanical normalization includes:

- trimming surrounding whitespace;
- collapsing accidental repeated whitespace;
- normalizing Unicode consistently;
- applying language-appropriate case handling where it does not change meaning.

The canonical linguistic form should follow these initial rules:

- **Nouns:** store the noun without its article and in singular when a natural singular form exists.
- **Plural-only nouns:** preserve the plural when the noun is normally used only in plural, or when changing it to singular would change or distort its meaning.
- **Verbs:** store the infinitive.
- **Pronominal verbs:** preserve the pronominal marker when it is part of the verb being learned.
- **Verb patterns and complements:** preserve a preposition or other complement marker when it identifies a particular use, construction, or meaning of the verb.
- **Fixed multiword expressions:** preserve the complete expression as one learning unit. Apply the noun and verb rules inside it only when the result remains natural and does not destroy the fixed expression.

Illustrative French examples:

| Observed form | `expression_normalized` | Reason |
| --- | --- | --- |
| `les maisons` | `maison` | Article removed and noun changed to singular. |
| `vacances` | `vacances` | Commonly used as a plural noun in this meaning. |
| `pensait à` | `penser à` | Verb changed to infinitive and its meaningful preposition preserved. |
| `se souvenait de` | `se souvenir de` | Pronominal form and complement pattern preserved. |
| `avait besoin de` | `avoir besoin de` | Fixed multiword expression preserved in canonical form. |

This means that `jouer`, `jouer à`, and `jouer de`, for example, may remain separate normalized expressions when the complement pattern represents a different use worth learning separately.

The normalized form must support grouping without erasing meaningful distinctions. It is not necessarily a simple lowercase transformation and it must never replace the original `expression` used for display and exact context highlighting.

The AI generation result must include `expression_normalized`. Choosing the correct lemma, preserving a fixed expression, and identifying a meaningful verb complement are linguistic tasks and therefore belong to the AI processor. The server only validates technical constraints such as type, length, and normalized whitespace before storing the value; it does not attempt to derive the canonical linguistic form itself.

Until that AI result exists, `expression_normalized` may be `NULL` and the queue temporarily displays the original `expression`. A successful generation result must populate the field before the card becomes `ready`.

## Saving AI instructions

The instructions used by Work are part of the behavior of the generation system and should be durable, versioned data.

Saving them provides:

- traceability when generated cards differ over time;
- a way to know which rules produced a card;
- safer instruction updates;
- a basis for comparing output quality between versions.

The first version can store one active instruction record per purpose and create a new version whenever the instruction changes. Existing cards keep their original `ai_instruction_id`.

## AI-related workflow

### 1. Collect selected expressions

The application inserts one `queued` card record for each expression the learner chooses in a reading. The same insertion mechanism is used when an expression comes from a selection inside an existing card.

At this point the record contains configuration and expression data, but its generated fields, including `expression_difficulty`, are still `NULL`.

### 2. Periodically claim a batch

A recurring process runs at an interval such as once per minute.

It should:

1. recover or requeue work that exceeded the configured generation timeout;
2. select up to ten `queued` records;
3. claim them so another processor cannot claim the same records;
4. set their status to `generating`;
5. set `worker_task_id` and `worker_started_at`;
6. increment `generation_attempts`;
7. send one batch request to Work.

The claim must be atomic or guarded by the current status. Two scheduler invocations must not be able to process the same queued row independently.

### 3. Accept and validate AI results

Each result item must include the application's card `id`. The batch-level Work task is correlated by `worker_task_id`, while the card ID identifies each result inside the batch.

For every returned item, the result processor validates:

- that the card exists and belongs to the expected batch;
- that it is still in a state that accepts the result;
- that expression, context, translations, and offsets satisfy the schema;
- that the context slice identified by the offsets equals the focus expression;
- that `expression_difficulty` is a valid A1–C2 value;
- that the requested language and topic still match the card.

After successful validation, it stores:

- context;
- focus offsets;
- expression translation;
- context translation;
- AI-assigned expression difficulty;
- the AI instruction reference;
- completion timestamps and diagnostic metadata.

It then moves the card to `ready`.

One malformed result should not permanently block every other queued card. Valid items can complete, while missing or invalid items can be returned to `queued` or marked with an error for retry according to the retry policy.

## Stuck-task recovery

`worker_started_at` exists specifically to prevent one task from blocking the generation flow indefinitely.

At the start of each scheduler run, the system can find records such as:

```sql
SELECT id, worker_task_id, worker_started_at
FROM cards
WHERE status = 'generating'
  AND worker_started_at < ?;
```

The threshold is an application decision. Records older than that threshold can be:

- returned to `queued` for another attempt;
- moved to a separate failed state if a later version introduces one;
- discarded after a configured maximum number of attempts;
- surfaced in an operational view for manual inspection.

The essential rule is that a timed-out item must not hold the rest of the queue behind it.

## Database-only application actions

The following operations should not require AI and should therefore be fast and predictable.

### A. List collected expressions with occurrence counts

The UI lists expressions that still have at least one non-Anki, non-discarded card. The displayed total occurrence count includes cards already saved to Anki, because the history is part of the learning signal.

Conceptually:

```sql
SELECT
  target_language,
  COALESCE(expression_normalized, expression) AS expression_key,
  MIN(COALESCE(expression_normalized, expression)) AS display_expression,
  COUNT(*) AS total_occurrences,
  SUM(CASE WHEN status = 'anki' THEN 1 ELSE 0 END) AS anki_occurrences,
  SUM(
    CASE
      WHEN status NOT IN ('anki', 'discarded') THEN 1
      ELSE 0
    END
  ) AS active_occurrences
FROM cards
WHERE status != 'discarded'
GROUP BY target_language, COALESCE(expression_normalized, expression)
HAVING active_occurrences > 0;
```

The exact query may also filter by `expression_difficulty`, topic, or the learner's current scope.

### B. Remove an early-stage entry

A learner can remove an unwanted record while it is still queued or in another explicitly deletable pre-acceptance state.

The server must enforce allowed states in the query rather than relying only on the UI:

```sql
DELETE FROM cards
WHERE id = ?
  AND status IN ('queued', 'ready', 'studying');
```

If preserving history is important, the UI can use the discard action instead of physical deletion.

### C. Pull a ready card into the study area

The application loads the complete card by ID and changes `ready` to `studying` through a guarded update.

The learner then sees the full context, focus highlighting, and optional translation controls rather than only the expression chip.

### D. Regenerate an unsatisfactory context

If the generated context is unsuitable, the application:

1. sets the card back to `queued`;
2. clears the context, offsets, translations, and active worker identifiers;
3. preserves the expression, history, scope, and generation-attempt count;
4. lets the background process claim it again.

This action requests a new card representation for the same expression.

### E. Mark a card as saved to Anki

Moving a card to `anki` records that the learner accepted it and completed the application's main lifecycle.

Later iterations may add Anki-specific metadata such as deck, note ID, model, export time, or synchronization state.

### F. Store a selected expression

When the learner selects text inside a card, the server validates the offsets against the displayed context and inserts a new `queued` card record for that expression.

No AI call happens in the selection request. The UI can immediately show the new expression chip because the database write is the completed action.

### G. Discard a card

The learner can decide not to continue with a particular card. Setting its state to `discarded` removes it from the active workflow while preserving the fact that it existed.

This differs from deletion: discard keeps history and can support later analytics or debugging.

## Queue chip UI design

The expression queue makes a clear visual distinction between work that is still waiting for AI generation and cards that are already complete.

The UI uses two vertically separated chip groups:

1. gray pending chips at the top;
2. blue ready chips below them.

### Visual mockup

The mockup uses the visual language of the previous Vocabulary Study application: a white tablet workspace, restrained gray borders, rounded controls, blue primary actions, and pale-yellow context highlighting. The surrounding application is de-emphasized so the queue behavior remains the focus.

![Queue chip UI mockup with the surrounding application de-emphasized](img/queue-chip-ui-mockup.png)

### Compact wireframe

```text
Preparing
[ les maisons ]  [ se souvenait de ]
[ avait besoin de ]

Ready to study
[ maison  3 ]  [ se souvenir de  2 ]
[ avoir besoin de  1 ]
```

### Pending group

The upper group contains cards with `queued` or `generating` status.

- Chip color: gray or another neutral theme color.
- Label: the exact highlighted `expression` selected by the learner.
- Width: fit the label content with consistent horizontal padding; do not use a fixed chip width or leave unnecessary trailing space.
- Count: not shown.
- Grouping: not performed because `expression_normalized` is not available yet.
- Status cue: the gray styling and the group-level “Preparing” label show that the chip is unfinished; no per-chip ellipsis or spinner is needed.

The chip appears immediately after the expression is stored in D1. The learner does not wait for AI normalization before seeing it.

### Ready group

The lower group contains expressions whose card generation has completed.

- Chip color: blue or the application's primary ready-state color.
- Label: `expression_normalized`, the canonical form returned by the AI.
- Count: shown beside the label.
- Grouping key: `(target_language, expression_normalized)`.
- Meaning of the count: the number of cards recorded for that canonical expression, including previous learning history according to the application's counting rule.

Different observed forms can therefore appear under one chip. For example, cards created from `les maisons`, `maison`, and `maisons` can contribute to the blue `maison` chip.

### Difficulty filter counts

The card view can show the number of currently available expressions beside each difficulty option:

```text
All available (38)
A1 (4)
A2 (7)
B1 (12)
B2 (9)
C1 (5)
C2 (1)
```

These numbers are not stored as application state or as cached totals. The UI queries the current database contents whenever it needs them so the values remain accurate as cards are generated, accepted, discarded, or otherwise change status.

Each count represents distinct canonical expressions, using `expression_normalized`, rather than the number of card rows. Only cards that:

- have completed AI processing;
- have `ready` status;
- belong to the currently selected target language;
- belong to the currently selected topic;
- have a non-null `expression_normalized` and `expression_difficulty`;

are included.

The A1–C2 values are grouped by `expression_difficulty`. **All available** counts the distinct `expression_normalized` values across every difficulty level within the same language, topic, and `ready` scope. It should be calculated directly rather than by adding the displayed level counts, because the same canonical expression could otherwise be counted more than once if inconsistent AI classifications exist in separate card records.

A starting query for the per-level values is:

```sql
SELECT
  expression_difficulty,
  COUNT(DISTINCT expression_normalized) AS available_expression_count
FROM cards
WHERE target_language = ?
  AND topic = ?
  AND status = 'ready'
  AND expression_normalized IS NOT NULL
  AND expression_difficulty IS NOT NULL
GROUP BY expression_difficulty;
```

The chip count and the difficulty-filter count have different meanings. A blue chip can show how many card records or historical occurrences exist for one canonical expression. The difficulty selector shows how many distinct, AI-processed expressions are currently available to study within the selected topic.

### Transition between groups

When AI generation finishes successfully:

1. the gray chip representing the original selected form is removed;
2. the returned `expression_normalized` identifies the destination blue chip;
3. an existing blue chip receives an updated count, or a new blue chip is created;
4. the complete card becomes available for the normal study action.

```text
[ les maisons ]
          │ generation completed
          ▼
[ maison  3 ]
```

The transition may be animated subtly, but it should not interrupt the learner or move the page unexpectedly.

### Empty states

If no expressions are waiting, the pending group can be hidden or show a short message such as “Nothing is being prepared.”

If no generated cards are ready, the ready group can show “No cards are ready yet.” The pending group remains visible so the learner can still understand that work is in progress.

### Accessibility

Color must not be the only status indicator. The section headings, status text, or a small progress symbol distinguish pending and ready chips for users who cannot rely on gray and blue alone.

The count should have an accessible label such as “3 cards for maison” rather than being announced as an unexplained number.

## UI consequences

The proposed data model supports a more continuous interface:

- the current study cards remain usable while generation is running;
- queued and generating expressions appear immediately as gray chips using their original highlighted form and no count;
- completed expressions move to a separate blue group that uses `expression_normalized` as the label and grouping key;
- the blue chip displays the combined occurrence count for that canonical expression;
- occurrence counts reveal prior exposure;
- ready cards can be pulled into study explicitly;
- translations appear instantly from stored data;
- regeneration returns a card to the visible queue instead of showing a blocking loader;
- one stuck generation item does not freeze unrelated work.

The UI is therefore a view over durable workflow state rather than a temporary representation of one running AI request.

## What this design deliberately gives up

The design accepts several limitations:

- no arbitrary fragment translation in the primary flow;
- no expectation of immediate card generation;
- no multiple focus expressions inside one card;
- one generated context per card and expression;
- less direct control over when Work completes a particular item;
- some delay before a newly collected expression becomes a complete card.

These are intentional compromises. They trade flexibility for continuity, predictability, and a much smaller amount of user-visible waiting.

## What this design gains

- Initial and ongoing study are primarily database-driven.
- AI latency moves out of the learner's critical path.
- Expression collection remains immediate.
- Translation reveal becomes immediate.
- Generation is naturally batched.
- Queue progress becomes visible and understandable.
- Duplicate expressions become useful learning history.
- Stuck tasks can be recovered using durable timestamps and retry state.
- AI instructions and generated results become traceable.
- The application depends on one continuous background generation process instead of many interactive AI workflows.

## Possible later normalization

The wide card table is an intentional starting point, not necessarily the final schema.

After real usage reveals the access patterns, possible extra entities include:

- `generation_batches` for one Work task shared by several cards;
- `generation_attempts` for a complete retry and error history;
- `expressions` for a canonical expression shared by multiple cards;
- `card_translations` if several translation languages are required;
- `anki_exports` for synchronization history;
- user preference or study-scope tables;
- an outbox table for reliable event delivery.

These tables should be introduced only when they solve an observed problem. The first implementation keeps the card as the central entity so the complete workflow is easy to understand and build.

## Summary

Version 1 treated AI-backed context generation and translation too much like fast request–response database operations. Pre-generating the initial card batch improved startup, but interactive AI requests still interrupted study, and queue stalls could stop progress entirely.

Version 2 changes the model rather than only tuning the queue:

1. translations are generated once and stored with each card;
2. arbitrary on-demand translation is removed from the main flow;
3. selected and suggested expressions are stored immediately in D1;
4. a periodic process generates cards in batches;
5. the UI exposes the queue and lets the learner continue studying;
6. generated cards are pulled into the active study area when ready;
7. durable timestamps and state transitions prevent one stuck task from blocking the system;
8. non-AI operations remain ordinary, fast database operations.

The result is a system with far less visible AI handling. The learner works primarily with durable database state, while AI continuously prepares future material in the background.
