# Reading and Expression Discovery Flow

## Visual mockups

<p align="center">
  <img
    src="../design/img/reading-view-empty-html.png"
    alt="Translate mode with no highlights and Discard article available"
    width="32%"
  >
  <img
    src="../design/img/reading-view-html.png"
    alt="Highlight mode with gray and blue expressions and Finish reading available"
    width="32%"
  >
  <img
    src="../design/img/reading-view-translated-html.png"
    alt="A French sentence highlighted in lavender with its saved Hungarian translation in the bottom bubble"
    width="32%"
  >
</p>

## Purpose

The learner can read a sentence’s translation or highlight expressions to create cards. Each reading uses the target language selected on the Start Page and has a fixed topic and difficulty level.

## Opening a reading

On [**Choose a topic**](02-topic-page.md), select **Read an article**, choose a topic, and open a title from the [Reading Library](03-library-page.md).

The mode switch defaults to **Translate**. The instruction below it changes with the active mode.

## Translating a sentence

> Tap a sentence to see it in Hungarian. Tap a gray highlight to remove it. Tap the bubble to hide the translation.

The hint follows the [translation rule](../content-generation/01-automatic-ai-generation-flow.md#translation-language). For Hungarian readings, replace “Hungarian” with “English” in the hint.

A pale lavender background marks the entire sentence, including any saved expressions. The translation bubble replaces the bottom action. Tapping another sentence moves the lavender highlight and updates the bubble.

The app uses the tapped character’s position to find the [saved sentence translation](03-library-page.md#sentence-aligned-translations) in `readings.translations`. The app loads the translations with the reading, so the learner can check a sentence immediately.

Tapping a gray highlight in either mode [removes the selection](../content-generation/03-card-generation.md#removing-a-selection) and keeps the translation bubble in its current state. In **Translate** mode, tapping a blue highlight or the surrounding text translates the whole sentence.

Tap the bubble, the same sentence, or either side margin to close the translation and restore the bottom action. The lavender highlight clears. Scrolling the reading keeps the translation open.

## Selecting expressions

> Highlight a word or phrase to create a card. Tap a gray highlight within 60 seconds to remove it.

Switching to **Highlight** closes the translation and clears the sentence highlight. The 60-second correction period continues in both modes.

The learner can select several words or phrases in a reading using touch or pencil input. [Card Generation](../content-generation/03-card-generation.md) explains when each highlight appears, how to remove it, and when the system can process it.

When the learner reopens an unfinished reading, the app restores the saved highlights and shows their current state.

## Reading actions

The **X** in the header returns to the [Reading Library](03-library-page.md) with the same topic, filters, and scroll position. The reading stays available with its saved highlights.

The bottom action depends on the number of saved selections. Both actions return the learner to the previous view.

- **Discard article** appears when the reading has no selections. It changes the reading’s status to `discarded`.
- **Finish reading** appears when the reading has at least one selection. Tapping it accepts all saved selections, including gray ones, and sets the reading’s status to `finished`. Each card keeps its original [60-second correction period](../content-generation/03-card-generation.md#when-generation-can-start).

## Saved highlight persistence

The `readings.highlights` column stores a JSON array in D1 `TEXT`. Each object records one selection in the learner’s reading history. The server uses [D1 JSON functions](https://developers.cloudflare.com/d1/sql-api/query-json/) to update individual objects.

```json
[
  {
    "card_id": "7fff806c-e211-4a91-bb7b-07bc6d7d4501",
    "expression": "prendre son temps",
    "start": 86,
    "end": 103,
    "created_at": 1767225600000
  },
  {
    "card_id": "326505df-b25d-43ce-8760-522e0aed8deb",
    "expression": "elle hésite",
    "start": 241,
    "end": 252,
    "created_at": 1767225635000
  }
]
```

Each object stores the following values.

- `card_id` stores the new card’s UUID v4 and identifies the selection within the reading, even after the learner deletes the card.
- `created_at` stores the card’s original creation time in [Unix milliseconds](../02-version2.0-data-design.md#timestamps).
- `expression` contains the exact selected text.
- `start` and `end` mark the first included and first excluded positions in `readings.text`. The app uses the same [UTF-16 offsets](../02-version2.0-data-design.md#source-context-snapshot) when saving and restoring a highlight. The source text stays fixed so the range continues to match the expression.

**Adding a highlight.** The reading view uses the same [card creation endpoint](../content-generation/03-card-generation.md#selecting-an-expression) as the card list. The server creates the card and appends the highlight to the current array in one transaction. It saves the same `created_at` on both and returns `card_id` and `created_at` to the client.

**Withdrawing a selection.** The client sends `reading_id` and `card_id`. The server finds the highlight by `card_id` in the specified reading. If the card is still `ai_pending` and less than 60 seconds old, the server removes the highlight and deletes the card in one transaction.

Each change updates only the affected item in the latest stored array. Independent requests can run in parallel because the client never replaces the full array.

**Restoring highlights.** When the learner reopens the reading, the client uses each saved `created_at` to show the highlight in gray for the first 60 seconds and in blue thereafter. The client reads the timestamps directly from `readings.highlights` without looking up the cards. The client draws highlights from oldest to newest so the last selection stays on top.

**Deleting a completed card.** A generated card appears in the **Card list** even if the learner has yet to finish the reading. If the learner [deletes the card](05-card-list-page.md#delete-permanently) there, the expression is still highlighted in blue when they reopen the reading.

## Style notes

The HTML and CSS mockups are the source of truth for exact dimensions, colors, typography, spacing, and component placement. The notes below record only the design reasoning and behavior that are not self-explanatory from those files.

### Reading experience

Reading paragraphs remain left-aligned rather than fully justified. Full justification can create uneven gaps between words on tablet and mobile widths, making foreign-language word boundaries and text selection harder to follow. The reading column should target approximately `60–75` characters per line to preserve a comfortable reading rhythm.

The title, metadata, close button, mode switch, and instruction stay in place as the text scrolls. The bubble expands to show the full translated sentence in the bottom action area. Only the reading text scrolls.

The shorter text shown in the visual mockup demonstrates the structure of the view rather than the intended production length.

### Reading metadata

The header displays the CEFR level and current topic title as static metadata, for example **B2 · Food, Cooking and Eating Out**. Each reading keeps its original level and `topic_id`. Renaming the topic updates the displayed label while the reading text and highlights stay intact.

### Shared palette

Reading and Card list share the same [highlight colors](../content-generation/03-card-generation.md#highlight-colors). The lavender sentence background keeps gray and blue expression highlights visible. Both views use muted blue (`#3F6FAE`) for active controls, near-white surfaces, thin slate-gray borders, and subtle shadows.
