# Card List Flow

<p align="center">
  <img src="../design/img/create-cards-unfiltered.png" alt="Card list with all levels visible and all translations hidden" width="32%">
  <img src="../design/img/create-cards-unfiltered-translated.png" alt="Card list with no active difficulty filters and translations visible only on the first card" width="32%">
</p>

<p align="center">
  <img src="../design/img/create-cards-unfiltered-selections.png" alt="Unfiltered card list with translations hidden, two gray selections and two blue selections" width="32%">
  <img src="../design/img/create-cards-filtered.png" alt="Card list with only B1 and B2 selected, translations hidden and no additional highlights" width="32%">
</p>

The card list lets learners review generated cards, collect new expressions, and save accepted cards to Anki. The [design rationale](../01-version2.0-design-rationale.md) explains why generation runs in the background. The [card data model](../02-version2.0-data-design.md) defines the stored fields and status changes.

## Opening a card list

The topic selected on the [Topic Page](02-topic-page.md) appears directly below **Card list**, in the same style as the metadata below a reading title. Each card shows its own CEFR level. **X** returns to the Topic Page with **Card list** selected.

## Restoring cards

The app saves the selected topic key in [application state](../03-application-state.md) as `cards_topic`. The app applies the saved difficulty levels from `cards_filter` and restores eligible cards from `cards_actual` in their saved order. Only cards that match the selected language, topic, and filters appear in the study area.

## Selecting expressions

The pencil button above the card list controls text selection across all visible cards. It uses the same 48 × 48 px circle as the translation button. Selection starts off. Tap the pencil to turn it on. The hint asks the learner to highlight a word or phrase in an example sentence. Tap it again to turn selection off.

Selecting a phrase in the example sentence creates a [separate card](../content-generation/03-card-generation.md) with its own [source context](../02-version2.0-data-design.md#source-context-snapshot). The current card remains available during generation.

The pale yellow highlight marks the card’s own expression at `[focus_start, focus_end)`. When the learner reopens the card, only this highlight appears. Earlier selections from the example continue through generation independently.

## Completed cards and study order

The six difficulty filters sit above the study area. When a card reaches `ai_completed`, it becomes eligible for display. The app updates the occurrence count for its normalized expression and keeps the current cards in place while [background generation](../content-generation/01-automatic-ai-generation-flow.md) continues.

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

The six level buttons appear in one row on the Card list page. Tap a level to select or clear it. Cards at any selected level are shown. By default, all buttons are off and cards at every level are shown. Selecting all six levels also shows every level.

Each level with available cards shows a small circular badge on the button’s lower-right edge. The badge counts every `ai_completed` card at that level for the selected language and topic, including cards already on screen.

For example, if B1 has twelve available cards and three of them share the expression *maison*, the B1 badge shows **12**. Those three cards each contribute one to the total. The **×3** badge beside *maison* counts the cards for that expression in the current view.

## Studying available cards

Opening the view loads the cards saved in `cards_actual`. The app fills any empty spots with the oldest eligible completed cards and adds their IDs to the list. Cards stay `ai_completed` while they are shown.

The learner sees:

- the generated context;
- the focus expression highlighted in pale yellow;
- the stored expression translation;
- the stored context translation.

Each card has one translation button to the left of the expression. Tap it to show both stored translations. Tap it again to hide both. Each card keeps its own translation state.

The active translation button and the active pencil use the same blue background and white icon as a selected level filter. The top row shows all levels with translations hidden on the left and the first card translated on the right. The bottom row shows [two gray and two blue selections](../content-generation/03-card-generation.md#highlight-colors) on the left and only the **B1** and **B2** filters active on the right.

The expression translation appears below the expression. The example sentence spans the full width of the card’s content area. A thin line separates the sentence from its translation below. Both translations use the same text size as the example sentence.

## Available card actions

Each card has three buttons in the expression row. From left to right, they are **Delete**, **Regenerate**, and **Save to Anki**. **Regenerate** and **Save to Anki** share a gray background and dark icons. A thin blue ring highlights **Save to Anki**.

### Delete permanently

The trash button permanently deletes the selected `ai_completed` card. The server checks its status before deletion and removes the card ID from `cards_actual`. Other cards for the same expression keep their own records.

### Regenerate

Use the circular arrow when the generated example or translation needs work. The app generates fresh content from the original expression and its saved source context. The same card returns to `ai_pending` with up to three new attempts.

### Save to Anki

**Save to Anki** accepts the card for study in Anki and changes its status to `anki`.

## Empty state

If no completed cards match the topic and active filters, the study area shows **No cards are ready yet**.

## Accessibility

The pencil button has the accessible name **Select text** and exposes its selection mode through `aria-pressed`. The hint updates when the mode changes.

Counts need accessible labels such as **3 available cards for maison** rather than being announced as unexplained numbers.

Card controls must be large enough for touch input on a tablet.

## Resulting experience

The card list reflects the saved state of each card:

- current cards remain usable during generation;
- completed expressions become full study cards without an intermediate selection step;
- the oldest eligible card is presented first;
- repeated available cards become visible through the normalized-expression count on each card;
- stored translations appear immediately;
- regeneration runs in the background;
- one stuck generation item does not freeze unrelated study activity.
