# Card List Flow

<p align="center">
  <img src="../design/img/create-cards-unfiltered.png" alt="Card list with all levels visible and all translations hidden" width="32%">
  <img src="../design/img/create-cards-unfiltered-translated.png" alt="Card list with no active difficulty filters and translations visible only on the first card" width="32%">
</p>

<p align="center">
  <img src="../design/img/create-cards-unfiltered-selections.png" alt="Unfiltered card list with translations hidden, two gray selections and two blue selections" width="32%">
  <img src="../design/img/create-cards-filtered.png" alt="Card list with only B1 and B2 selected, translations hidden and no additional highlights" width="32%">
</p>

The card list lets learners review generated cards, collect new expressions, and prepare cards for Anki. The [design rationale](../01-version2.0-design-rationale.md) explains why generation runs in the background. The [card data model](../02-version2.0-data-design.md) defines the stored fields and status changes.

## Opening a card list

The topic selected on the [Topic Page](02-topic-page.md) appears directly below **Card list**, in the same style as the metadata below a reading title. Each card shows its own CEFR level. **X** returns to the Topic Page with **Card list** selected.

Each time the learner opens the list, it shows all `ai_completed` cards for the selected language and topic, oldest first.

## Selecting expressions

The pencil button above the card list controls text selection across all visible cards. It uses the same 48 × 48 px circle as the translation button. Selection starts off. Tap the pencil to turn it on. The hint asks the learner to highlight a word or phrase in an example sentence. Tap it again to turn selection off. The learner can tap a gray highlight to undo it even with the pencil off.

Selecting a phrase in the example sentence creates a [separate card](../content-generation/03-card-generation.md) with its own [source context](../02-version2.0-data-design.md#source-context-snapshot). The current card remains available during generation.

The pale yellow highlight marks the card’s own expression at `[focus_start, focus_end)`. Additional highlights last only for the current visit. The learner typically collects new expressions from the example and then accepts the original card in the same visit.

Reopening the list restores only the pale yellow highlight, even if a new selection is less than 60 seconds old. The learner can no longer undo that selection from the example. The new card keeps its original [generation schedule](../content-generation/03-card-generation.md#when-generation-can-start).

## Completed cards and study order

Cards appear in order of creation. When two cards share a timestamp, the server sorts their UUIDs in ascending text order. A regenerated card returns to its original position in that order if it still matches the filters.

Each card header shows:

- `expression_normalized` as the learner-facing canonical expression;
- `expression_difficulty` immediately to its right;
- a neutral gray count badge immediately after the difficulty.

The badge counts currently available, AI-processed cards with the same `expression_normalized` in the selected language, topic, and difficulty scope. The current card is included. Approving, deleting, or regenerating one of those cards causes the live count to decrease.

For example, cards collected from `les maisons`, `maison`, and `maisons` can all contribute to the count shown beside a `maison` card after AI normalization.

## Difficulty filters

The six level buttons appear in one row on the Card list page. Tap a level to select or clear it. Cards at any selected level are shown. Each visit starts with all six buttons off and all levels visible. Selecting all six levels also shows every level.

Each level with available cards shows a small circular badge on the button’s lower-right edge. The badge counts every `ai_completed` card at that level for the selected language and topic, including cards already on screen.

For example, if B1 has twelve available cards and three of them share the expression *maison*, the B1 badge shows **12**. Those three cards each contribute one to the total. The **×3** badge beside *maison* counts the cards for that expression in the current view.

## Studying available cards

A card keeps its `ai_completed` status while the learner reviews it.

The learner sees:

- the generated context;
- the focus expression highlighted in pale yellow;
- the stored expression translation;
- the stored context translation.

Each card has one translation button to the left of the expression. Tap it to show both stored translations. Tap it again to hide both. Each card keeps its own translation state. The pencil works independently of the translation button. The learner can highlight text in the original example sentence while both translations are visible.

The active translation button and the active pencil use the same blue background and white icon as a selected level filter. The top row shows all levels with translations hidden on the left and the first card translated on the right. The bottom row shows [two gray and two blue selections](../content-generation/03-card-generation.md#highlight-colors) on the left and only the **B1** and **B2** filters active on the right.

The expression translation appears below the expression. The example sentence spans the full width of the card’s content area. A thin line separates the sentence from its translation below. Both translations use the same text size as the example sentence.

## Available card actions

Each card has three buttons in the expression row. From left to right, they are **Delete**, **Regenerate**, and **Save to Anki**. **Regenerate** and **Save to Anki** share a gray background and dark icons. A thin blue ring highlights **Save to Anki**.

### Delete permanently

The trash button permanently deletes the selected `ai_completed` card. The server checks the card’s status before deletion. Other cards for the same expression keep their own records. If the card came from a reading, its [blue highlight](04-reading-page.md#saved-highlight-persistence) stays visible when the learner reopens the reading.

### Regenerate

Use the circular arrow when the generated example or translation needs work. The app generates fresh content from the original expression and its saved source context. The same card returns to `ai_pending` with up to three new attempts.

### Save to Anki

**Save to Anki** marks the card as `anki_ready` and removes it from the list. The chat [saves the card to Anki](../02-version2.0-data-design.md#saving-cards-to-anki) and updates its status after Anki confirms the save.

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
