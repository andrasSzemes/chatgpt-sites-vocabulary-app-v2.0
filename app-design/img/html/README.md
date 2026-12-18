# HTML Design Mockups

This directory is the editable design source for the Reading and Create Cards flows. The HTML pages share the same design tokens, components, local DM Sans font files, and fixed `1086 × 1448` canvas.

## Views

- [`start-page.html`](start-page.html): localized slogan, language selector, and two primary learning actions;
- [`reading.html`](reading.html): focused reading view;
- [`level-selector.html`](level-selector.html): full-page CEFR-level selector;
- [`topic-selector.html`](topic-selector.html): full-page topic selector.
- [`create-cards.html`](create-cards.html): Create Cards queue and active study-card view.
- [`create-cards-filter-selector.html`](create-cards-filter-selector.html): Create Cards difficulty filter with **All available** and live counts.
- [`create-cards-topic-selector.html`](create-cards-topic-selector.html): Create Cards topic selector using the same structure as Reading with the Create Cards blue theme.

The Reading and Create Cards topic selectors share the same layout and interaction rules. The Create Cards variant changes only the active blue theme and its return target.

The pages can be opened directly in a browser. The selectors in the reading view link to their corresponding full-page designs, and choosing an option or clicking elsewhere returns to the reading view.

## Generate the PNG snapshots

From the repository root, run:

```sh
node app-design/img/html/render-mockups.mjs
```

The renderer uses a local Chrome or Chromium installation and writes these files to `app-design/img/`:

- `start-page-home-mockup.png`;
- `reading-view-html.png`;
- `reading-level-selector-html.png`;
- `reading-topic-selector-html.png`;
- `create-cards-view.png`;
- `create-cards-filter-selector.png`;
- `create-cards-topic-selector.png`.

Do not edit these PNG files directly. Update the HTML or shared CSS and regenerate them instead.

## Structure

- `css/tokens.css`: shared font declarations, colors, dimensions, and spacing values;
- `css/components.css`: shared page, close control, and action-button rules;
- `css/start-page.css`: Start Page composition, flags, and action rules;
- `css/views.css`: layout rules for the Reading view and its two selector views;
- `css/create-cards.css`: layout and component rules for the Create Cards view;
- `css/create-cards-filter.css`: full-page Create Cards difficulty-filter rules;
- `fonts/`: local DM Sans files used for deterministic rendering;
- `render-mockups.mjs`: dependency-free snapshot renderer.
