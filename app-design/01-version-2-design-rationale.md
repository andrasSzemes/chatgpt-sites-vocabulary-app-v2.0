# Vocabulary App 2.0: Design Rationale

## Purpose

This document records why Vocabulary App 2.0 is needed and how the main design decisions follow from the first version's behavior.

The goal is not merely to reorganize the database. The goal is to keep the learning experience responsive even when AI generation takes tens of seconds or several minutes.

The central decision is:

> Vocabulary App 2.0 should be database-driven during study. AI generation should happen asynchronously in the background and should not block the learner's current activity.

The resulting learner workflow is specified in [Create Cards Flow](06-create-cards-flow.md). The shared processing pattern is defined in [Automatic AI Generation Flow](08-automatic-ai-generation-flow.md), while the card schema and domain-specific configuration are specified in [Vocabulary App 2.0: Card Data Model and Background Generation](09-version-2-data-design.md).

## Application context

Vocabulary App is a tablet-friendly language-learning application built with ChatGPT Sites. The learner studies vocabulary through cards. Each card presents one target expression inside a natural context, such as a sentence or short paragraph.

ChatGPT Work performs the AI operations that create learning material. Because completion time is unpredictable, durable database state must exist independently of the current UI session and of a particular Work execution.

## The first version's data model

The main unit in the first version was a context containing one highlighted expression. The application stored:

- the context text;
- the highlighted word or expression;
- the start position of the selected occurrence;
- the end position of the selected occurrence.

This structure made rendering a card straightforward. The UI knew exactly which part of the text to highlight even when the same character sequence appeared more than once.

Cards were loaded as a batch. While reading a card, the learner could select another unfamiliar expression, which became the basis of another card.

Translations were not durable application data. After the learner selected part of a context, the application requested an AI-generated explanation or translation. The result existed only in the currently displayed UI state.

## Why the first model was initially reasonable

For a conventional database-backed application, the original interaction would be acceptable:

1. The learner requests an operation.
2. The server performs a fast query.
3. The UI displays the result almost immediately.

The first version demonstrated that AI-backed operations behave differently. Generating a context or translation could take approximately 20 seconds, but it could also take several minutes. This changed the problem from data retrieval into asynchronous workflow management.

## The first optimization

The first optimization stopped generating the initial batch of cards while the learner waited.

Instead, cards were generated in advance and stored in the database. The application loaded completed cards when it opened, making the initial experience feel nearly instantaneous.

This solved startup latency, but it did not solve card creation from an expression selected during study. That operation still required an on-demand AI request.

## The remaining generation problem

A learner may find many unfamiliar expressions in one session. In one observed case, approximately ten expressions were selected while reading a group of cards.

ChatGPT Work did not reliably return ten independent responses immediately. A response arrived much later and was handled as a batch. Work may combine several pending tasks into one unit, and the application cannot fully control that scheduling decision.

The first version introduced a queue so requests would eventually be processed. This improved reliability, but it did not solve the user-experience problem:

- processing could still take several minutes;
- the learner mainly saw a loading state during that time;
- progress through the cards was interrupted;
- a stuck task could block the rest of the queue;
- after approximately ten minutes of waiting for one blocked queue, the design was no longer acceptable.

The conclusion was that making the queue more reliable was not enough. Study itself had to stop depending on immediate queue completion.

## Platform constraint

The project needs the tablet-oriented UI provided by ChatGPT Sites.

The available mobile and tablet ChatGPT flow did not provide the required embedded UI for a standalone MCP server. The application therefore remains on Sites and continues using ChatGPT Work for AI processing.

The design must work around Work's latency and operational behavior rather than replacing Sites with a standalone MCP application.

## Alternative considered: multiple Work processors

One possible approach was to distribute tasks between several Work chats or dots:

- one processor for translations;
- one processor for card generation;
- possibly additional processors for other task categories.

This might improve throughput, but it does not remove waiting. It also increases the amount of infrastructure whose behavior is only partially observable from the application.

The first Work setup already required several hours of investigation even though it followed the documentation. Restarting ChatGPT eventually resolved the issue, but the underlying failure was not easy to diagnose.

Version 2 should therefore reduce interactive AI dependencies instead of relying on several opaque processors. Additional processors remain a later option if they solve an observed bottleneck.

## Optimization target for version 2

There are two AI-dependent areas to optimize:

1. context and card generation;
2. translation.

Batching is one technical option, but the more important question is which learning workflow remains acceptable to the learner.

After selecting the target language, difficulty, and topic, AI use should move almost entirely into the background. This reduces flexibility, but it gives the learner a continuous database-driven experience.

## Decision 1: store translations with the card

The free-form translation workflow is removed from the primary experience.

Version 2 assumes that the learner understands most of the context and needs help mainly with the card's target expression. Card generation therefore also creates and stores:

- a translation of the target expression;
- a translation of the complete context.

The UI reveals these saved translations without starting a new AI request.

The learner cannot select an arbitrary fragment and request a new fragment-specific translation during normal study. This removes one complete source of latency and simplifies the state model.

An on-demand translation escape hatch could be added later if full-context translation proves insufficient. It would deliberately reintroduce waiting and would require a separate non-blocking interaction.

## Decision 2: collect expressions before generating cards

New cards can originate from:

1. expressions selected in a generated reading;
2. expressions selected while studying existing cards.

Neither source starts immediate individual AI generation. The application first stores the expression in D1 and shows it in a visible queue. A background process later generates complete cards in batches.

This changes waiting into collection and planning. The learner can continue studying while seeing which expressions are pending and which cards are ready.

The detailed behavior is described in [Create Cards Flow](06-create-cards-flow.md).

## Decision 3: simplify selection

Selection remains available, initially with pencil input on the tablet, but its purpose becomes narrower:

- selection adds an expression to the generation queue;
- selection does not request an immediate translation;
- selection does not add several focus expressions to one card.

Each card has one focus expression and one context generated specifically for it.

Version 1 could reuse one context for several selected expressions. Version 2 accepts one purpose-built context per expression in exchange for a simpler and more predictable model.

## Decision 4: keep the card as the main entity

The first implementation keeps the card as the main database entity. A queued expression is an incomplete card that progresses through generation and study states.

The initial table may be relatively wide. That is acceptable because the immediate priority is to capture every value required by the complete lifecycle. Normalization should follow observed access patterns rather than precede working code.

The complete card schema, lifecycle, normalization rules, and generation configuration are documented in [Vocabulary App 2.0: Card Data Model and Background Generation](09-version-2-data-design.md).

## What this design deliberately gives up

The design accepts several limitations:

- no arbitrary fragment translation in the primary flow;
- no expectation of immediate card generation;
- no multiple focus expressions inside one card;
- one generated context per card and expression;
- less direct control over when Work completes a particular item;
- some delay before a collected expression becomes a complete card.

These are intentional compromises. They trade flexibility for continuity, predictability, and substantially less user-visible waiting.

## What this design gains

- Initial and ongoing study are primarily database-driven.
- AI latency moves out of the learner's critical path.
- Expression collection remains immediate.
- Translation reveal becomes immediate.
- Generation is naturally batched.
- Queue progress becomes visible and understandable.
- Repeated expressions become useful learning history.
- Stuck tasks can be recovered using durable timestamps and retry state.
- AI instructions remain version-controlled together with the application code.
- The application depends on one continuous background generation process instead of many interactive AI workflows.

## Resulting direction

Version 1 treated AI-backed context generation and translation too much like fast request-response operations. Pre-generating the initial card batch improved startup, but interactive AI requests still interrupted study and queue stalls could stop progress entirely.

Version 2 changes the model rather than only tuning the queue:

1. translations are generated once and stored with each card;
2. arbitrary on-demand translation is removed from the primary flow;
3. selected expressions are stored immediately in D1;
4. a periodic process generates cards in batches;
5. the UI exposes durable queue state and allows study to continue;
6. generated cards are pulled into the active study area when ready;
7. durable timestamps and state transitions prevent one stuck task from blocking the system;
8. non-AI operations remain ordinary, fast database operations.

The learner works primarily with durable database state while AI continuously prepares future material in the background.
