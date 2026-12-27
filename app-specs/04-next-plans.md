# Next Plans

## Status

The following ideas are possible later additions to Vocabulary App 2.0. They are not final decisions yet. The purpose of this document is only to preserve the direction for later consideration.

The current baseline remains the database-driven direction described in [Vocabulary App 2.0: Design Rationale](01-version2.0-design-rationale.md), with its learner workflow and implementation detailed in [Card List Flow](pages/05-card-list-page.md), [Automatic AI Generation Flow](content-generation/01-automatic-ai-generation-flow.md), and [Card Data Model and Background Generation](02-version2.0-data-design.md).

## Background generation while the app is closed

If cards or retries often wait until the learner reopens the app, a background scheduler could [check the queue](content-generation/01-automatic-ai-generation-flow.md#starting-the-next-batch) when a card’s 60-second correction period ends or a Work attempt times out after one hour.

## A longer text for discovering expressions

Instead of asking the system to add five isolated expressions, the application could generate a longer and more interesting text based on the selected:

- target language;
- difficulty level;
- topic.

The text could contain approximately thirty sentences. The learner would read it and select unfamiliar or useful expressions directly from it. Those selections would then enter the normal card-generation queue.

This would create a second learning activity in the application:

1. studying already generated vocabulary cards;
2. reading a longer text and collecting expressions for future cards.

A short wait is more acceptable here than during ordinary card study. Requesting a new text is an explicit content-generation action, so the UI can show that the text is being prepared without blocking the existing cards.

## Alternative: store several prepared texts

Instead of generating a discovery text only when the learner requests one, the application could keep approximately three prepared texts for a language–level–topic combination.

For every stored text, the application could record:

- whether it has been opened;
- whether the learner considers it processed;
- which expressions were selected from it;
- whether it should remain available or be replaced.

```text
French + B1 + travel
├── Text 1: processed, expressions already collected
├── Text 2: currently being read
└── Text 3: ready to open
```

This would remove most waiting from the feature because the learner could open an already prepared text. When one is processed, the background system could generate a replacement.

The disadvantage is that some generated texts might never be used, and the number of stored texts could grow if many languages, levels, and topics are active.

## How selections would join the existing workflow

A selected expression from a discovery text should not create a new generation mechanism.

The application would store the exact selected text and its position in the source text, then add a normal queued card record. The existing card-generation processor would later create a dedicated card context and translations for it.

```text
Discovery text
      │ selection
      ▼
Queued expression in D1
      │
      ▼
Normal background card generation
```

This keeps the discovery feature connected to the same card lifecycle instead of building a parallel card system.

## Topic deletion

The first version supports [creating and editing topics](pages/02-topic-page.md#creating-and-editing-topics). Deletion is a later decision. It requires a rule for linked readings, cards, pending generation jobs, and progress across languages.

## Choosing a translation language for readings and cards

A future version could let learners override the [default translation language](content-generation/01-automatic-ai-generation-flow.md#translation-language) for both readings and cards. Decide whether to keep existing translations or regenerate them when the learner changes this setting.

## Questions to decide later

- Should discovery texts be generated on demand or kept in a prepared pool?
- If a pool is used, are three texts enough for one language–level–topic combination?
- Are texts stored per user or can some be shared?
- What exactly marks a text as processed?
- Should the selected sentence itself become the card context, or should the card generator always create a new context?

A stored pool of texts can be considered later if the reading feature is useful but waiting for a new text feels disruptive.
