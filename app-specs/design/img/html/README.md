# HTML Design Mockups

This directory is the editable design source for the Reading and Card List flows. The HTML pages share the same design tokens, components, local DM Sans font files, and fixed `1086 × 1448` canvas.

## Views

- [`start-page.html`](start-page.html): localized slogan and seven language flags that open the topic overview;
- [`reading.html`](reading.html): [Translate mode](reading.html#empty), [Highlight mode](reading.html#selected), and a [sentence with its Hungarian translation](reading.html#translated);
- [`create-cards.html`](create-cards.html): B2 cards with the second card translated. The mixed-level previews show [all translations hidden](create-cards.html#unfiltered), [the first card translated](create-cards.html#unfiltered-translated), or [two removable and two final selections](create-cards.html#unfiltered-selections). The [filtered preview](create-cards.html#filtered) shows B1 and B2 cards with translations closed and no extra selections.
- [`create-cards-filter-selector.html`](create-cards-filter-selector.html): earlier full-page Create Cards difficulty filter.
- [`create-cards-topic-selector.html`](create-cards-topic-selector.html): earlier full-page topic selector.
- [`reading-manager.html`](reading-manager.html): shared topic overview for readings and cards, [creating a topic](reading-manager.html#new-topic) and [editing a topic](reading-manager.html#edit-topic), reading lists, and generation requests.

The pages can be opened directly in a browser. Reading selection and generation are handled by the Reading Library, while the opened Reading view displays its level and topic as fixed metadata.

In **Translate** mode, tap any sentence to see its Hungarian translation. Tap the bubble, the same sentence, or either side margin to return to the reading actions.

In **Highlight** mode, select a phrase to try the 60-second correction period. The mockup uses local selections and sample translations. Reloading the page resets the example.

In either view, select a word and then a longer phrase containing it. Tap the word to remove the newer gray phrase. The first highlight reappears with its original timer.

The topic mockup keeps new topics and edits in the current browser tab. Closing the tab clears those changes.

## Animated previews

The Markdown previews share [one animated GIF](../start-page-home-mockup.gif) rendered from [the start page](start-page.html). The GIF uses 600 × 800 pixels and five frames per second. It keeps the four-second language interval and fits one revolution into six 28-second cycles for a seamless loop.

The [topic loading GIF](../reading-manager-loading.gif) shows the [loading preview](reading-manager.html#loading) at 25 frames per second. The three dots grow and shrink from left to right in a 1.2-second loop.

Both GIFs are separate exports.

## Generate the PNG snapshots

From the repository root, run:

```sh
node app-specs/design/img/html/render-mockups.mjs
```

The renderer uses a local Chrome or Chromium installation and writes these files to `app-specs/design/img/`:

- `start-page-home-mockup.png`;
- `reading-view-empty-html.png`;
- `reading-view-html.png`;
- `reading-view-translated-html.png`;
- `create-cards-view.png`;
- `create-cards-unfiltered.png`;
- `create-cards-unfiltered-translated.png`;
- `create-cards-unfiltered-selections.png`;
- `create-cards-filtered.png`;
- `create-cards-filter-selector.png`;
- `create-cards-topic-selector.png`;
- `reading-manager.png`;
- `reading-manager-cards.png`;
- `reading-manager-new-topic.png`;
- `reading-manager-edit-topic.png`;
- `reading-manager-reading-list.png`;
- `reading-manager-reading-list-empty.png`;
- `reading-manager-modal-empty.png`;
- `reading-manager-modal.png`.

Do not edit these PNG files directly. Update the HTML or shared CSS and regenerate them instead.

## Structure

- `css/tokens.css`: shared font declarations, colors, dimensions, and spacing values;
- `css/components.css`: shared page, close control, and action-button rules;
- `css/start-page.css`: slogan, circular language layout, selection prompt, and footer;
- `css/views.css`: reading layout, mode switch, sentence highlight, and translation bubble;
- `css/create-cards.css`: layout and component rules for the Card list view;
- `css/create-cards-filter.css`: full-page Card list difficulty-filter rules;
- `css/reading-manager.css`: topic inventory, pencil buttons, topic form, available-reading selection, and level-management modal;
- `topics.js`: sample topics and session storage for new and edited topics;
- `fonts/`: local DM Sans files used for deterministic rendering;
- `render-mockups.mjs`: dependency-free snapshot renderer.
