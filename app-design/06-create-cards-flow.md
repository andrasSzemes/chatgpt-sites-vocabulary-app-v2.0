# Create Cards Flow

<p align="center">
  <img src="img/reading-manager-cards.png" alt="Choose a topic with Create cards selected and card counts for each topic" width="32%">
  <img src="img/create-cards-view.png" alt="Create Cards with B2 selected and nine available expressions" width="32%">
</p>

Create Cards lets learners review generated cards, collect new expressions, and save accepted cards to Anki. The [design rationale](01-version-2-design-rationale.md) explains why generation runs in the background. The [card data model](09-version-2-data-design.md) defines the stored fields and status changes.

## Choosing a topic

On **Choose a topic**, select **Create cards** to see card counts for each topic in the selected language. **Preparing** counts cards in `ai_pending` or `ai_processing`, including expressions saved during the one-minute grace period. The count drops when a card reaches `ai_completed` or `ai_failed`.

Select a topic row to open its completed cards. The topic name appears as plain text directly below **Create cards**, using the same style as the metadata below the reading title. Each card shows its own CEFR level. The **X** returns to **Choose a topic** with **Create cards** selected. From there, select another topic or switch to **Read an article**.

## Restoring cards

The app saves the selected topic key in [application state](07-application-state.md) as `cards_topic`. Create Cards applies the saved difficulty levels from `cards_filter` and restores eligible cards from `cards_actual` in their saved order. Only cards that match the selected language, topic, and filters appear in the study area.

## Sources of new expressions

New cards can originate from two places:

1. an expression highlighted in a generated reading;
2. an expression highlighted inside an existing vocabulary card.

Both sources join the same queue. Neither starts an immediate individual AI request.

## Entry from the Reading flow

Saving a highlight creates an `ai_pending` card. Generation can start after the one-minute correction period. Each highlight follows its own timer, even if the learner closes the reading.

The Reading flow is specified separately in [Reading and Expression Discovery Flow](05-reading-flow.md).

## Entry from an existing card

The pencil button above the card list controls text selection across all visible cards. It uses the same 48 × 48 px circle as the translation button. Selection starts off. Tap the pencil to turn it on. The hint asks the learner to highlight a word or phrase in an example sentence. Tap it again to turn selection off.

Selecting a word or phrase in the source text creates a separate `ai_pending` card. The [source snapshot](09-version-2-data-design.md#source-context-snapshot) preserves the surrounding text and the selected range. The current card stays available while generation runs.

### Highlights inside an example sentence

The pale yellow highlight marks the card’s own expression at the exact range `[focus_start, focus_end)`. The learner can collect other expressions from the same example. Each selection follows the [Reading correction period](05-reading-flow.md#deleting-expressions-within-the-grace-period).

| Highlight | Meaning |
| --- | --- |
| Pale yellow (`#F6E8BD`) | The card’s focus expression keeps this color throughout the example. |
| Gray (`#E4E8ED`) | Tap a newly saved selection during its first minute to remove it and delete the new pending card. |
| Blue (`#CFE0F5`) | After one minute the selection becomes final and eligible for generation. |

Each selection uses the new card’s server-defined `created_at`. Turning off the pencil or leaving the page keeps the timer running. The server allows removal only while the new card is `ai_pending` and less than sixty seconds old.

## Completed cards and study order

The six difficulty filters sit above the study area. When a card reaches `ai_completed`, it becomes eligible for display. The app updates the occurrence count for its normalized expression and keeps the current cards in place while [background generation](08-automatic-ai-generation-flow.md) continues.

The study area follows a deterministic oldest-first order:

1. keep valid cards already stored in `cards_actual` in their saved order so reopening the view preserves the current working position;
2. when the study area is first populated or a place becomes available, select the oldest eligible card by `created_at ASC` and use `id ASC` as the tie-breaker;
3. after a card is accepted, deleted, or returned for regeneration, fill the open place with the next oldest eligible card.

Each card header shows:

- `expression_normalized` as the learner-facing canonical expression;
- `expression_difficulty` immediately to its right;
- a neutral gray count badge immediately after the difficulty.

The badge counts currently available, AI-processed cards with the same `expression_normalized` in the selected language, topic, and difficulty scope. The current card is included. Saving, deleting, or regenerating one of those cards causes the live count to decrease.

For example, cards collected from `les maisons`, `maison`, and `maisons` can all contribute to the count shown beside a `maison` card after AI normalization.

## Difficulty filters

The six level buttons appear in one row on the Create Cards page. Tap a level to select or clear it. Cards at any selected level are shown. By default, all buttons are off and cards at every level are shown. Selecting all six levels also shows every level.

Each level with at least one available expression shows a small circular badge on the button’s lower-right edge. The number shows how many distinct expressions are available at that level for the selected language and topic. The server counts distinct `expression_normalized` values among `ai_completed` cards, including those already on screen.

For example, a **12** badge on B1 means twelve distinct expressions are available at B1. The **×3** badge on a card means three available cards share that expression in the current view.

## Studying available cards

Opening the view loads the cards saved in `cards_actual`. The app fills any empty spots with the oldest eligible completed cards and adds their IDs to the list. Cards stay `ai_completed` while they are shown.

The learner sees:

- the generated context;
- the focus expression highlighted in pale yellow;
- the stored expression translation;
- the stored context translation.

Each card has one translation button to the left of the expression. Tap it to show both stored translations. Tap it again to hide both. Each card keeps its own translation state.

The active translation button and the active pencil use the same blue background and white icon as a selected level filter. The mockup shows both translations on the second card with text selection turned off.

The expression translation appears below the expression. The example sentence spans the full width of the card’s content area. A thin line separates the sentence from its translation below. Both translations use the same text size as the example sentence.

## Available card actions

Each card has three buttons in the expression row. From left to right, they are **Delete**, **Regenerate**, and **Save to Anki**. **Regenerate** and **Save to Anki** share a gray background and dark icons. A thin blue ring highlights **Save to Anki**.

### Delete permanently

The trash button permanently deletes the selected `ai_completed` card. The server checks its status before deletion and removes the card ID from `cards_actual`. Other cards for the same expression keep their own records.

### Regenerate

Use the circular arrow when the generated example or translation needs work. The app generates fresh content from the original expression and its saved source context. The same card returns to `ai_pending` with up to three new attempts. **Choose a topic** includes it in **Preparing** while generation is pending or in progress.

### Save to Anki

**Save to Anki** accepts the card for study in Anki and changes its status to `anki`.

## Empty state

If no completed cards match the topic and active filters, the study area shows **No cards are ready yet**.

## Accessibility

The pencil button has the accessible name **Select text** and exposes its selection mode through `aria-pressed`. The hint updates when the mode changes.

Counts need accessible labels such as **3 available cards for maison** rather than being announced as unexplained numbers.

Card controls must be large enough for touch input on a tablet.

## Resulting experience

The Create Cards UI is a view over durable workflow state rather than a representation of one running AI request:

- current cards remain usable during generation;
- the topic overview shows how many cards are being prepared;
- completed expressions become full study cards without an intermediate selection step;
- the oldest eligible card is presented first;
- repeated available cards become visible through the normalized-expression count on each card;
- stored translations appear immediately;
- regeneration runs in the background;
- one stuck generation item does not freeze unrelated study activity.
