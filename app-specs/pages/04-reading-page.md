# Reading and Expression Discovery Flow

## Visual mockups

<p align="center">
  <img
    src="../design/img/reading-view-empty-html.png"
    alt="Reading view without selections and with Discard article available"
    width="36%"
  >
  <img
    src="../design/img/reading-view-html.png"
    alt="Reading view with selections and with Finish reading available"
    width="36%"
  >
</p>

## Purpose

The learner chooses which expressions to turn into cards by highlighting them in a generated text. Each reading uses the target language selected on the Start Page and has a fixed topic and difficulty level.

## Opening a reading

On [**Choose a topic**](02-topic-page.md), select **Read an article**, choose a topic, and open a title from the [Reading Library](03-library-page.md).

## Selecting expressions

The learner can select several words or phrases in a reading using touch or pencil input. [Card Generation](../content-generation/03-card-generation.md) explains when each highlight appears, how to remove it, and when the system can process it.

When the learner reopens an unfinished reading, the app restores the saved highlights and shows their current state.

## Reading actions

**X** returns to the [Reading Library](03-library-page.md) with the same topic, filters, and scroll position. The reading stays available with its saved highlights.

The bottom action depends on the number of saved selections. Both actions return the learner to the previous view.

- **Discard article** appears when the reading has no selections. It changes the reading’s status to `discarded`.
- **Finish reading** appears when the reading has at least one selection. It changes the status to `finished`. Each selection already follows its own [generation schedule](../content-generation/03-card-generation.md#when-generation-can-start).

## Saved highlight persistence

The `readings.highlights` column stores a JSON array in D1 `TEXT`. Each object links one selected passage to the card created from it. The server uses [D1 JSON functions](https://developers.cloudflare.com/d1/sql-api/query-json/) to update individual objects.

```json
[
  {
    "id": "highlight-104",
    "card_id": "card-104",
    "expression": "prendre son temps",
    "start": 86,
    "end": 103
  },
  {
    "id": "highlight-105",
    "card_id": "card-105",
    "expression": "elle hésite",
    "start": 241,
    "end": 252
  }
]
```

Each object stores the following values.

- `id` identifies the highlight within the reading. The server returns it to the client as `highlight_id`.
- `card_id` identifies the new card separately.
- `expression` contains the exact selected text.
- `start` and `end` mark the first included and first excluded positions in `readings.text`. The app uses the same [UTF-16 offsets](../02-version2.0-data-design.md#source-context-snapshot) when saving and restoring a highlight. The source text stays fixed so the range continues to match the expression.

**Adding a highlight.** The server creates the card and appends the highlight to the current array in one transaction. It returns `highlight_id`, `card_id`, and the card’s `created_at`.

**Removing a highlight.** The client sends `reading_id`, `highlight_id`, and `card_id`. The server verifies that the highlight belongs to the reading and points to that card. If [removal is still allowed](../content-generation/03-card-generation.md#removing-a-selection), it removes the matching object and deletes the card in one transaction.

Each change updates only the affected item in the latest stored array. Independent requests can run in parallel because the client never replaces the full array.

**Restoring highlights.** When the learner reopens the reading, the server returns each highlight with the matching card’s status and `created_at`. The UI uses these values to restore the [highlight colors](../content-generation/03-card-generation.md#highlight-colors).

## Style notes

The HTML and CSS mockups are the source of truth for exact dimensions, colors, typography, spacing, and component placement. The notes below record only the design reasoning and behavior that are not self-explanatory from those files.

### Reading experience

Reading paragraphs remain left-aligned rather than fully justified. Full justification can create uneven gaps between words on tablet and mobile widths, making foreign-language word boundaries and text selection harder to follow. The reading column should target approximately `60–75` characters per line to preserve a comfortable reading rhythm.

Only the reading text scrolls. The title, reading metadata, instruction, close action, and bottom actions remain visible. A short reading may leave white space above the actions; it should not be stretched merely to fill the screen.

The shorter text shown in the visual mockup demonstrates the structure of the view rather than the intended production length.

### Reading metadata

The header displays the CEFR level and current topic title as static metadata, for example **B2 · Food, Cooking and Eating Out**. Each reading keeps its original level and `topic_id`. Renaming the topic updates the displayed label while the reading text and highlights stay intact.

### Shared palette

Reading and Card list share the same [highlight colors](../content-generation/03-card-generation.md#highlight-colors). Both views use muted blue (`#3F6FAE`) for active controls, near-white surfaces, thin slate-gray borders, and subtle shadows.
