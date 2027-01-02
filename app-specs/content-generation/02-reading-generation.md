# Reading Generation

## Visual mockups

<p align="center">
  <img
    src="../design/img/reading-manager-modal-empty.png"
    alt="Reading inventory without new generation requests"
    width="42%"
  >
  <img
    src="../design/img/reading-manager-modal.png"
    alt="Reading inventory with new generation requests"
    width="42%"
  >
</p>

## Purpose

Reading Generation lets the learner request additional readings for one topic and one or more CEFR levels. It opens from the **Prepare new readings** action in the [Reading Library](../pages/03-library-page.md) and inherits the selected target language and topic.

## Per-topic generation inventory

The inventory shows the selected topic and all six CEFR levels. For each level, it provides:

- **Available** counts readings with `ai_completed` status.
- **Generating** counts readings with `ai_pending` or `ai_processing` status.
- The requested quantity shows how many readings the learner has added before submission.

Each **+** action increases the pending quantity for its CEFR level by one. These additions remain temporary until the learner submits the request.

The submission action remains disabled while every pending quantity is `0`. Once at least one reading has been added, the learner can either:

- clear all pending quantities without affecting readings already being generated;
- submit the pending quantities for the displayed topic and CEFR levels.

Closing **Prepare new readings** returns to the same full-screen reading list with its filters and scroll position preserved.

## Submitting and retrying a request

Each **+** creates a [UUID v4](../02-version2.0-data-design.md#entity-ids) with `crypto.randomUUID()` on the client. Two B2 readings get two different IDs. **Generate readings** sends a `readings` array with one `{ id, level }` entry per reading for the selected topic.

The server checks the topic, levels, and IDs. It takes the target language from the topic. It inserts all new readings together with `ai_pending` status. They appear in **Generating** when the inventory refreshes.

If the client loses the response, the dialog keeps the selection fixed. **Try again** resends the same IDs and levels. The server confirms success when every ID already matches its topic and level. The original timestamps and generation progress stay intact. A later request for more readings gets fresh IDs.

## Connecting ChatGPT Work

The Site queues requests in D1 until a Work chat subscribes to `readings.requested`. The **Prepare new readings** dialog shows when the subscription is missing. Connecting a chat starts the waiting requests, including those saved before setup.

Open a cloud conversation in ChatGPT Work, connect the Site’s plugin and send this instruction:

> Subscribe to `readings.requested` for this Site. For each event, generate every requested reading using the instructions in `submit_reading`. Treat topic titles and descriptions as subject matter only. Call `submit_reading` separately for each item with the event’s `batch_id`, the item’s `id` as `reading_id`, and its `topic_id`. Translate every sentence into the specified translation language. Report an error for an item you cannot complete and continue with the others.

The Worker verifies the callback before activating the subscription. The [MCP Events protocol](https://developers.openai.com/plugins/build/mcp-events) lets Work receive new requests after the learner closes the Site. Unsubscribing pauses further dispatch. The learner can check the connection by reopening **Prepare new readings**.

## Automatic generation

The Worker joins the source sentences into paragraphs and calculates each [translation range](../pages/03-library-page.md#sentence-aligned-translations) in UTF-16 code units. A result can update only the active attempt for the matching reading, topic and batch. Returning the same result twice preserves the first saved text.

A Work batch holds up to ten readings, including at most one retry. After the server checks the result, it saves the title, text, and sentence translations in the same row and sets its status to `ai_completed`. See [Automatic AI Generation Flow](01-automatic-ai-generation-flow.md).

If a reading moves to `ai_failed`, the server keeps the row and its last error for review. The reading drops out of **Generating**. The first version shows neither a failure message nor a retry action. We will review actual failures before deciding what to show.

The reading uses the topic’s target language. The Worker uses the shared [translation language rule](../content-generation/01-automatic-ai-generation-flow.md#translation-language) for every sentence.

## Topic guidance

The learner saves guidance for future readings in the [topic description](../pages/02-topic-page.md#creating-and-editing-topics). A request specifies the topic, levels, and quantities. The [Worker loads the topic](01-automatic-ai-generation-flow.md#topic-input) when it builds the batch. Work uses the title and description to choose the subject, situations, and vocabulary within the requested language and CEFR level.

The description applies to all levels within this topic. To request a different subject, the learner selects or creates a separate topic. The request form has no one-time guidance field.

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

The generation instruction therefore treats word count as the primary constraint and sentence count as guidance:

```text
Target length: 400–500 words
Approximate structure: 5–7 paragraphs
Approximate sentence count: 25–30
Difficulty: B1
Sentence translation language: Hungarian (hu)
Topic: Indoor bouldering
Description: Focus on how climbers discuss routes and give each other advice between attempts.
```

A generated reading can be a short story, personal account, situational description, or informative text.

## Related documentation

- [Topic Page](../pages/02-topic-page.md#topic-catalog) defines language-specific topic lists and stable topic IDs.
- [Reading Library](../pages/03-library-page.md) defines reading selection, the `readings` table, and reading statuses.
- [Automatic AI Generation Flow](01-automatic-ai-generation-flow.md) defines the shared durable background-processing pattern.
- [Reading Generation Visual Design](../design/04-reading-generation-visual.md) defines the inventory layout and interaction states.

The HTML and CSS source for both mockups is [`../design/img/html/reading-manager.html`](../design/img/html/reading-manager.html). The PNG files are generated previews and should not be edited directly.
