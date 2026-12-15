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

1. reading an article and discovering useful expressions;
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
| Main action labels | Bold, `700` |
| `A project by Andras Szemes` | Regular, `400` |
| Support text | Regular, `400` |

The two footer lines use the same DM Sans Regular size and weight. Neither line is italicized or otherwise emphasized. Both use an understated medium neutral gray, approximately `#6B7280`, rather than the near-black used for primary labels.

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

- flag diameter: approximately `36–44px` on tablet and desktop;
- space between flags: approximately `16–20px`;
- active ring: `3px` using the application's primary blue;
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
- a generous touch target covering the complete icon-and-label area.

The design should avoid heavy rectangular cards around these actions. The icons themselves provide the primary visual structure, with a subtle hover, pressed, or focus treatment around the complete clickable area.

### Read an article icon

Use the Lucide [`BookOpenText`](https://lucide.dev/icons/book-open-text) icon.

It combines an open book with visible text lines, distinguishing the action from a generic library or saved-book feature. It communicates active reading rather than only stored content.

### Create cards icon

Use the Lucide [`LayersPlus`](https://lucide.dev/icons/layers-plus) icon.

The stacked layers represent a set of vocabulary cards, while the plus sign communicates creating new study material. It is more specific to this workflow than a generic plus or document icon.

Both icons come from the same [Lucide](https://lucide.dev/) visual system and are released under the ISC License. Using one icon family gives them matching stroke weight, proportions, and corner treatment.

Once the application code is initialized with React, the icons can be used directly:

```tsx
import { BookOpenText, LayersPlus } from "lucide-react";

<BookOpenText size={88} strokeWidth={1.5} aria-hidden="true" />
<LayersPlus size={88} strokeWidth={1.5} aria-hidden="true" />
```

Recommended icon treatment:

- size: approximately `80–96px` on tablet and desktop;
- stroke width: `1.5`, keeping the appearance light and refined;
- color: the application's primary blue or a dark neutral;
- labels: centered and placed approximately `12–16px` below the icons;
- both action areas must have clear keyboard focus and pressed states.

## Action destinations

### Read an article

This opens the article-reading flow documented in [Article Reading and Expression Discovery Flow](article-reading-flow.md). The language selected on the start page becomes the article's target language.

The article view then allows the learner to choose a difficulty level and topic before reading and selecting expressions.

### Create cards

This opens the existing vocabulary-card and Expression queue interface documented in [Vocabulary App 2.0: Data Design and Background Generation Plan](v2-data-design.md).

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
- Lucide `BookOpenText` for **Read an article**;
- Lucide `LayersPlus` for **Create cards**;
- two equal circular action surfaces side by side in the tablet layout, with their labels below;
- DM Sans for every visible text element, with both footer lines using the same Regular style;
- the author and coffee note in the lower-right corner.

Changing the selected language updates both the active flag ring and the localized slogan.
