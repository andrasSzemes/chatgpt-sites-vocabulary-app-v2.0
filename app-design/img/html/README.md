# HTML Design Mockups

This directory is the editable design source for the Reading and Create Cards flows. The HTML pages share the same design tokens, components, local DM Sans font files, and fixed `1086 × 1448` canvas.

## Views

- [`start-page.html`](start-page.html): localized slogan, language selector, and two primary learning actions;
- [`reading.html`](reading.html): focused reading view with empty and selected-expression action states;
- [`create-cards.html`](create-cards.html): Create Cards view with six inline difficulty filters, the queue, and completed cards.
- [`create-cards-filter-selector.html`](create-cards-filter-selector.html): earlier full-page Create Cards difficulty filter.
- [`create-cards-topic-selector.html`](create-cards-topic-selector.html): full-page topic selector for the Create Cards workflow.
- [`reading-manager.html`](reading-manager.html): topic inventory with per-level availability, active generation, and requested quantities.

The pages can be opened directly in a browser. Reading selection and generation are handled by the Reading Library, while the opened Reading view displays its level and topic as fixed metadata.

## Generate the PNG snapshots

From the repository root, run:

```sh
node app-design/img/html/render-mockups.mjs
```

The renderer uses a local Chrome or Chromium installation and writes these files to `app-design/img/`:

- `start-page-home-mockup.png`;
- `reading-view-empty-html.png`;
- `reading-view-html.png`;
- `create-cards-view.png`;
- `create-cards-filter-selector.png`;
- `create-cards-topic-selector.png`;
- `reading-manager.png`;
- `reading-manager-cards.png`;
- `reading-manager-reading-list.png`;
- `reading-manager-reading-list-empty.png`;
- `reading-manager-modal-empty.png`;
- `reading-manager-modal.png`.

Do not edit these PNG files directly. Update the HTML or shared CSS and regenerate them instead.

## Structure

- `css/tokens.css`: shared font declarations, colors, dimensions, and spacing values;
- `css/components.css`: shared page, close control, and action-button rules;
- `css/start-page.css`: Start Page composition, flags, and action rules;
- `css/views.css`: layout rules for the focused Reading view;
- `css/create-cards.css`: layout and component rules for the Create Cards view;
- `css/create-cards-filter.css`: full-page Create Cards difficulty-filter rules;
- `css/reading-manager.css`: topic inventory, available-reading selection, and level-management modal;
- `topics.js`: shared fixed topic keys and display labels used by the mockup views;
- `fonts/`: local DM Sans files used for deterministic rendering;
- `render-mockups.mjs`: dependency-free snapshot renderer.
