# Start Page

<p align="center">
  <img
    src="img/start-page-home-mockup.png"
    alt="Vocabulary App start page with language flags and two learning actions"
    width="600"
  >
</p>

## Status and purpose

Vocabulary App 2.0 now has two distinct learning activities:

1. completing a reading and discovering useful expressions;
2. creating and studying vocabulary cards.

The start page provides a calm, minimal entry point to both activities. It also establishes the active target language before the learner enters either workflow.

## Localized slogan

The final English slogan is:

> **One word a day makes a difference.**

The slogan changes together with the selected target language. Each version should express the same idea naturally rather than follow the English wording mechanically.

| Language | Slogan |
| --- | --- |
| French | **Un mot par jour fait toute la différence.** |
| English | **One word a day makes a difference.** |
| German | **Ein Wort am Tag macht den Unterschied.** |
| Hungarian | **Napi egy szó is sokat számít.** |
| Spanish | **Una palabra al día marca la diferencia.** |
| Italian | **Una parola al giorno fa la differenza.** |
| Dutch | **Eén woord per dag maakt het verschil.** |

Because French is selected in the initial mockup, the start page displays the French version.

## Typography

The start page uses [DM Sans](https://fonts.google.com/specimen/DM+Sans) as its single type family. Using one family keeps the interface visually consistent and reduces font loading without introducing a separate display or signature font.

| Element | DM Sans style |
| --- | --- |
| Localized slogan | Bold, `700` |
| Main action labels | Semibold, `600` |
| Main action descriptions | Regular, `400` |
| `A project by Andras Szemes` | Regular, `400` |
| Support text | Regular, `400` |

The two footer lines use the same DM Sans Regular size and weight. Neither line is italicized or otherwise emphasized. Both use an understated medium neutral gray, approximately `#6B7280`, rather than the near-black used for primary labels.

The Start Page shares the same restrained palette as Reading and Create Cards: a white page, muted `#3F6FAE` blue for interactive emphasis, near-white control surfaces, thin slate-gray borders, and subtle shadows. The HTML and CSS mockup is the source of truth for the exact values.

When application code is initialized, the relevant web-font styles should include regular and bold weights:

```css
font-family: "DM Sans", sans-serif;
```

## Language selector

The available languages appear in one centered horizontal row below the slogan.

| Language | Flag code |
| --- | --- |
| French | `fr` |
| English | `gb` |
| German | `de` |
| Hungarian | `hu` |
| Spanish | `es` |
| Italian | `it` |
| Dutch | `nl` |

English initially uses the United Kingdom flag. This can be revisited if a neutral language symbol becomes preferable to a country-specific representation.

Each language is represented by a small circular flag. The active language remains fully saturated and receives a clear circular selection ring. Unselected flags remain fully interactive but use approximately `60%` opacity, making their colors about `40%` paler than the selected flag.

Recommended visual behavior:

- flag diameter: approximately `64–68px` on tablet and desktop;
- space between flags: approximately `16–20px`;
- active ring: `3px` using the application's muted `#3F6FAE` blue;
- ring offset: `3–4px`, leaving a small gap around the flag;
- inactive flags: approximately `60%` opacity, while the active flag remains at `100%`;
- hover and keyboard-focus states must remain visible;
- every flag must have an accessible language label even when visible text is omitted.

The proposed flag source is [HatScripts Circle Flags](https://github.com/HatScripts/circle-flags), a collection of circular SVG country and language flags released under the MIT License. The SVGs can be installed with the project or referenced during prototyping with paths such as:

```text
https://hatscripts.github.io/circle-flags/flags/fr.svg
https://hatscripts.github.io/circle-flags/flags/gb.svg
https://hatscripts.github.io/circle-flags/flags/de.svg
https://hatscripts.github.io/circle-flags/flags/hu.svg
https://hatscripts.github.io/circle-flags/flags/es.svg
https://hatscripts.github.io/circle-flags/flags/it.svg
https://hatscripts.github.io/circle-flags/flags/nl.svg
```

Production should package the SVG assets with the application instead of depending on an external URL at runtime.

## Primary learning actions

Below the language selector, the two main actions appear as equal visual choices.

On a sufficiently wide screen they are placed next to each other. On a narrow mobile screen they can stack vertically while preserving the same order:

1. **Read an article**;
2. **Create cards**.

Each action consists of:

- one large minimal icon;
- its label directly below the icon;
- one short secondary line explaining the activity;
- a generous touch target covering the complete icon-and-label area.

The initial supporting lines are:

- **Read an article:** `Discover expressions in context`;
- **Create cards:** `Study your collected expressions`.

The design should avoid heavy rectangular cards around these actions. The icons themselves provide the primary visual structure, with a subtle hover, pressed, or focus treatment around the complete clickable area.

### Read an article icon

The custom duotone SVG shows an open book with visible text lines and two pale-blue highlighted passages. The highlights connect the icon directly to the expression-discovery activity rather than representing only generic reading or stored books.

### Create cards icon

The custom duotone SVG shows a small stack of rounded vocabulary cards with text lines and a separate blue plus badge. It communicates both the card object and the creation action more directly than the earlier abstract layers symbol.

Both icons are maintained as inline SVG in [`start-page.html`](img/html/start-page.html). They share the same primary stroke, lighter secondary strokes, rounded geometry, and visual weight without depending on an external icon package.

Recommended icon treatment:

- size: approximately `115–125px` of visible icon artwork on tablet and desktop;
- primary strokes: muted `#3F6FAE` blue with lighter `#829FC3` details;
- pale-blue filled details provide emphasis without making the icons feel solid or heavy;
- surface: a subtle blue-gray gradient inside a circular background with a thin slate-gray border and soft shadow;
- labels: centered and placed approximately `20–24px` below the circular icon surfaces;
- descriptions: centered below the labels in `18px` regular gray text;
- both action areas must have clear keyboard focus and pressed states.

## Action destinations

### Read an article

This opens the [Reading Library and Generation Requests](02a-reading-library.md) flow. The library is the entry view for choosing a topic. The language selected on the start page becomes the target language for the library and every reading opened from it.

Selecting a topic opens one of its available readings. The learner can then read the text and select expressions for future cards.

### Create cards

This opens the vocabulary-card and Expression queue interface documented in [Create Cards Flow](02c-create-cards-flow.md).

The language selected on the start page becomes the active target language for the card and queue workflow.

## Author and support note

The lower-right corner contains a quiet personal signature:

> A project by Andras Szemes<br>
> buy me a coffee if you like it

Both footer lines use DM Sans Regular at the same readable size and the same secondary gray color, approximately `#6B7280`. The support line sits directly below the author line with compact spacing and can become a link when a support destination exists.

This element must remain secondary to the learning actions. It should not look like a large donation button or compete with the two primary choices.

## Responsive behavior

### Wide screens and tablets

- keep all language flags in one centered row;
- show **Read an article** and **Create cards** next to each other;
- keep the signature anchored near the lower-right edge;
- preserve generous horizontal and vertical whitespace.

### Narrow screens

- keep the language selector on one row if it fits comfortably;
- if necessary, reduce flag size and spacing before allowing horizontal scrolling;
- stack the two learning actions vertically;
- move the signature below the actions while keeping it right-aligned.

## Initial design decisions

The initial visual mockup uses:

- **Un mot par jour fait toute la différence.** because French is selected;
- French as the initially selected language;
- a blue circular selection ring around the French flag;
- a custom highlighted open-book SVG for **Read an article**;
- a custom stacked-card SVG with a plus badge for **Create cards**;
- two equal circular action surfaces side by side in the tablet layout, with their labels below;
- short explanatory lines that visually connect each action icon to its purpose;
- a white page with near-white action surfaces, thin borders, subtle shadows, and muted `#3F6FAE` icon strokes;
- DM Sans for every visible text element, with both footer lines using the same Regular style;
- the author and coffee note in the lower-right corner.

Changing the selected language updates both the active flag ring and the localized slogan.
