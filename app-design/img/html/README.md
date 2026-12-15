# HTML Design Mockups

This directory is the editable design source for the Reading flow. The HTML pages share the same design tokens, components, local DM Sans font files, and fixed `1086 × 1448` canvas.

## Views

- [`reading.html`](reading.html): focused reading view;
- [`level-selector.html`](level-selector.html): full-page CEFR-level selector;
- [`topic-selector.html`](topic-selector.html): full-page topic selector.

The pages can be opened directly in a browser. The selectors in the reading view link to their corresponding full-page designs, and choosing an option or clicking elsewhere returns to the reading view.

## Generate the PNG snapshots

From the repository root, run:

```sh
node app-design/img/html/render-mockups.mjs
```

The renderer uses a local Chrome or Chromium installation and writes these files to `app-design/img/`:

- `reading-view-html.png`;
- `reading-level-selector-html.png`;
- `reading-topic-selector-html.png`.

Do not edit these PNG files directly. Update the HTML or shared CSS and regenerate them instead.

## Structure

- `css/tokens.css`: shared font declarations, colors, dimensions, and spacing values;
- `css/components.css`: shared page, close control, and action-button rules;
- `css/views.css`: layout rules specific to the three views;
- `fonts/`: local DM Sans files used for deterministic rendering;
- `render-mockups.mjs`: dependency-free snapshot renderer.
