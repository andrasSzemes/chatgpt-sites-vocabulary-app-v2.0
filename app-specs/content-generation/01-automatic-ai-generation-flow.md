# Automatic AI Generation Flow

## Purpose

This document defines the reusable background-generation pattern shared by cards, readings, and future AI-generated records. It covers durable incomplete records, lifecycle states, optional grace periods, atomic batch claims, Work correlation, result validation, retries, and completion.

Feature-specific documents remain responsible for the generated content, required input fields, output schema, validation rules, UI labels, and selected lifecycle options.

## Core record model

Each item to be generated gets its own database row. A single request can create several rows. When generation succeeds, the server saves each result in the row created for that item.

```text
incomplete durable record
          │
          ▼
background AI processing
          │
          ▼
same record with validated generated fields
```

A separate request table would let the app keep a history of submissions. The current design tracks generation on the item rows.

Each implementation separates its columns into four groups:

| Field group | Availability | Purpose |
| --- | --- | --- |
| Identity and generation input | Required when the row is created | Identifies the future object and provides every stable input needed by the AI task. |
| Generated output | Nullable until completion | Stores the validated AI result. |
| Processing metadata | Updated by the background workflow | Correlates Work tasks, attempts, timeouts, and errors. |
| Lifecycle timestamps | Server time in [Unix milliseconds](../02-version2.0-data-design.md#timestamps) | Orders work and records state transitions. |

The common processing fields are:

| Field | Purpose |
| --- | --- |
| `id` | The [UUID v4](../02-version2.0-data-design.md#entity-ids) of the card or reading. Work returns it with the result. |
| `status` | Current AI-generation or domain lifecycle state. |
| `worker_task_id` | The UUID v4 of the active batch. |
| `worker_started_at` | Records when the current processing attempt began. |
| `generation_attempts` | Counts processing attempts. |
| `last_generation_error` | Stores diagnostic information from the latest failed attempt. |
| `created_at` | Server-defined creation time. It may also determine delayed eligibility. |
| `updated_at` | Server-defined time of the latest persisted state change. |

Required domain input fields remain non-null from creation. Generated fields remain nullable only while the record is incomplete. A conditional database constraint may require every generated field once the record reaches `ai_completed`.

The server confirms the request once the database write succeeds, and AI generation runs in the background.

## Shared AI lifecycle

Successful generation follows the same sequence for every record.

```text
ai_pending → ai_processing → ai_completed
```

| Status | Meaning |
| --- | --- |
| `ai_pending` | The incomplete domain record exists, but no active Work task has claimed it. |
| `ai_processing` | The background processor has claimed the record and assigned it to an active Work task. |
| `ai_completed` | The AI result has been returned, validated, and stored with every required generated field. The record is usable by the application. |
| `ai_failed` | All three automatic attempts failed. The record leaves the automatic queue. |

`ai_completed` is both the terminal state of AI generation and the starting state of the domain-specific user lifecycle. The UI does not need to display the database value literally. For example, an `ai_completed` reading appears as an available reading, while an `ai_completed` card appears as a ready card.

The later lifecycle remains domain-specific:

```text
Cards:
ai_pending → ai_processing → ai_completed → anki_ready → anki_saved
                   │              ├→ discarded
                   │              └→ regenerate → ai_pending
                   └→ ai_failed (third failed attempt)

Readings:
ai_pending → ai_processing → ai_completed → finished
                   │              └→ discarded
                   └→ ai_failed (third failed attempt)
```

## Optional grace period

A domain may delay generation so the learner can correct or withdraw a newly created record. The delay is optional and its duration belongs to the domain configuration.

When a grace period is used:

- eligibility is derived from the server-defined `created_at` rather than stored in another column;
- the row remains removable only while it is still `ai_pending` and newer than the cutoff;
- the background processor may claim it only when it is `ai_pending` and at or older than the same cutoff;
- removal and claim operations use complementary guarded conditions so both cannot succeed at the boundary.

If the domain does not provide a grace period, a new incomplete row becomes eligible immediately.

## Starting the next batch

The first version uses two ChatGPT Work processors. One generates readings and the other generates cards. Each processor has its own queue and can handle one batch at a time. The server can send a card batch while it waits for reading results, and vice versa.

D1 stores both Work subscriptions in `work_subscriptions`. The primary key `type` allows one row for `readings` and one for `cards`. Each processor uses its own callback URL, signing secret, and expiry time. Renewing or removing one subscription leaves the other in place.

After saving a request or a set of results from ChatGPT Work in D1, the server calls `tryStartNextBatch()` for the relevant processor. While the app is open, the client also asks the server to run this check for both processors once a minute. The server decides which records are ready and whether a batch can start.

```ts
async function requestGeneration(request) {
  await savePendingRecords(request)
  await tryStartNextBatch(processor)
}

async function submitResults(eventId, results) {
  await validateAndSaveResults(eventId, results)
  await tryStartNextBatch(processor)
}
```

The learner tells Work what to generate and which MCP tool to call when setting up each processor’s subscription. Work reuses those instructions for each batch. For each new batch, the Site sends the same event type with a fresh `eventId` and the new items. Work calls the Site’s result tool with the batch ID and each record’s ID.

A successful webhook response means ChatGPT got the event. The Site cannot see whether the batch is waiting, running, or stuck. It also cannot see if Work has room for another task. See [MCP Events delivery responses](https://developers.openai.com/plugins/build/mcp-events#handle-delivery-responses).

For example, the learner requests 20 readings. The server saves all 20 and sends the first ten. If Work returns seven results, the server saves them and waits for the other three. When the last three results arrive, the server sends the next ten readings. When the queue is empty, the function returns.

Closing the app stops the one-minute checks. Each time Work returns results, the server saves them and checks the queue again. Processing continues as long as Work responds and the next batch has eligible records.

If the app closes before a card’s 60-second correction period ends, the card can wait until the next queue check. The same applies when a Work attempt times out after one hour. Reopening the app resumes the checks.

## Claiming work

Each call to `tryStartNextBatch()` checks D1 for the selected processor. The Site waits until every item in the active batch has a saved result, a recorded failure, or an expired attempt. A processor can have only one active batch at a time.

1. **Handle timeouts.** Check the `ai_processing` records for this processor. An attempt expires one hour after `worker_started_at`. Move each expired record back to `ai_pending` if it has attempts left or to `ai_failed` after its third failure. If Work sends a result for an expired attempt, the server rejects it. See [Timeout and retries](#timeout-and-retries).
2. **Check the last batch.** If any record is still `ai_processing` and has time left, end this run.
3. **Pick the next batch.** Choose `ai_pending` records that are ready to send. Take at most one retry and fill the other places with first attempts. See [Batch composition](#batch-composition).
4. **Claim the batch.** In one atomic D1 operation, check that the processor is still free and the selected records are still eligible. Set their status to `ai_processing`, store the batch ID in `worker_task_id` and the start time in `worker_started_at`, and increment `generation_attempts`. If two results arrive together, only one caller can claim the next batch.
5. **Send the batch.** After the claim commits, send one MCP event for the claimed records. If the claim returned no records, stop.

If seven records finish and three time out with attempts left, the server keeps the seven results and puts all three other records back in `ai_pending`. The next batch can retry at most one of them.

### Batch composition

Each batch has room for at most one retry. The processor gives that slot to the record that timed out earliest among eligible retries. If no timed-out record is waiting, another eligible retry may use the slot. The remaining places go to eligible records awaiting their first attempt.

- With both kinds of work waiting, a ten-item batch takes one retry and up to nine first attempts.
- With only first attempts waiting, all ten places are available to them.
- With only retries waiting, the batch takes one retry.

The limit gives new work room to progress after several records time out together. If the active batch stalls again, the next batch can start once the remaining attempts expire.

## Sending batches and matching results

The server sends one request to Work for the whole batch. The request has one batch ID and one item for each record. Each item includes the record's `id` and the input Work needs to generate its result.

The server calls `crypto.randomUUID()` once per batch. It stores that UUID v4 as `worker_task_id` on every record in the batch and sends it as the MCP event’s `eventId`.

Work sends both IDs back with each result. The server uses the record ID to find the row and the batch ID to check that the result came from the task it is still waiting for.

The server keeps prompts and Work instructions in source code under version control.

### Translation language

The Worker requests Hungarian (`hu`) translations for all target languages except Hungarian. When `target_language` is `hu`, the Worker requests English (`en`). The same rule applies to every sentence in a reading and to both the expression and example sentence on a card.

### Topic input

The Worker reads the current title and description from the [topic catalog](../pages/02-topic-page.md#topic-catalog) when it builds each batch. Each item includes `topic_id`, `topic_title`, and the optional `topic_description`. If the description is empty, the title alone sets the subject. Topic text guides the content. The application controls the task, language, validation rules, and output format.

Edits affect readings and cards still waiting for a batch. For example, the learner requests three readings and edits the description after the Worker has sent one. That reading uses the previous description. The other two use the edited description when the Worker sends them.

Each retry or regeneration uses the current topic values. The server checks the stable `topic_id` alongside the record and batch IDs. Editing a topic leaves completed content intact.

## Checking results

The server checks each result on its own. It uses the record ID to find the row and the batch ID to check that the result came from its current Work task. The record must still be `ai_processing`, and the attempt must have time left. The server also checks the types and sizes of the returned values.

Each feature defines what a valid result looks like. For example, a card can require a CEFR level and offsets that point to the right expression in the generated text. If one result fails these checks, the server can still save the valid results from that batch.

## Saving a result

In one database operation, the server checks again that the result still matches the active attempt, saves the generated fields and any notes about the attempt, sets `status` to `ai_completed`, and sets `updated_at` to the current server time. Checking and saving together prevents a repeated or late result from updating the row again.

All required generated fields must be present before the record becomes `ai_completed`. A database check can enforce this for `ai_completed` and later states.

## Timeout and retries

An attempt expires after one hour, when `worker_started_at <= Date.now() - 3_600_000`. On the next queue check, the server clears the old task details and counts the attempt as failed. It keeps track of when each record timed out so it can retry the one that timed out first. A record with attempts left can be picked again on that same run.

If sending the MCP event fails, the records stay in `ai_processing`. The same one-hour timeout and retry rules apply.

Each round of generation allows up to three automatic attempts per record, including the first. A timeout, an error reported by Work, or a result that fails validation counts as one failure for that record. After the first or second failure, the record returns to `ai_pending`. After the third, it moves to `ai_failed` and leaves the automatic queue.

Sending the same Work task again keeps its task ID and counts as the same attempt. Starting a new attempt gives it a new task ID and keeps the record's `id`.

## What the UI shows

When a view opens or refreshes, the UI gets the latest statuses and counts from the server. It can also update the numbers on screen after a successful action. Each feature decides whether to check for updates regularly or after actions such as returning to a view.

The UI can count `ai_pending` and `ai_processing` together under **Preparing** or **Generating**. A record stops counting toward that total when it moves to `ai_failed`. Each feature decides where to show failures and whether to offer a manual retry.

## What each feature defines

- The table, the fields saved at creation, and the fields filled in after generation.
- The states a record can move to after `ai_completed`.
- Whether there is a grace period and what the user can withdraw during it.
- The batch size and which Work processor handles it.
- What the server sends to Work, what Work sends back, and how the server checks the content.
- Which IDs the server uses to recognize repeated task deliveries or results.
- What each generation status looks like in the UI and whether the user can retry a failure.

## Settings for cards and readings

| Decision | Cards | Readings |
| --- | --- | --- |
| Work processor | Dedicated card processor | Dedicated reading processor |
| Table | `cards` | `readings` |
| Grace period | One minute | Not set |
| Batch limit | Up to ten cards | Up to ten readings |

See [Card Data Model and Background Generation](../02-version2.0-data-design.md) and [Reading Generation](02-reading-generation.md) for the details specific to each feature.
