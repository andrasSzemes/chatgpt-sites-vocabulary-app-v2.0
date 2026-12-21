# Start Page Visual Design

<p align="center">
  <img
    src="../img/start-page-home-mockup.png"
    alt="Vocabulary App start page with language flags and two learning actions"
    width="500"
  >
</p>

This document defines the visual presentation of the [Start Page](../02-start-page.md). The HTML and CSS mockup is the source of truth for exact implementation values.

## Typography

The start page uses [DM Sans](https://fonts.google.com/specimen/DM+Sans) as its single type family. Using one family keeps the interface visually consistent and reduces font loading without introducing a separate display or signature font.

| Element | DM Sans style |
| --- | --- |
| Localized slogan | Bold, `700` |
| Main action labels | Semibold, `600` |
| Main action descriptions | Regular, `400` |
| `A project by Andras Szemes` | Regular, `400` |
| Support text | Regular, `400` |

When application code is initialized, the relevant web-font styles should include regular and bold weights:

```css
font-family: "DM Sans", sans-serif;
```

## Shared palette

The Start Page shares the same restrained palette as Reading and Create Cards: a white page, muted `#3F6FAE` blue for interactive emphasis, near-white control surfaces, thin slate-gray borders, and subtle shadows.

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

## Language selector

Selecting a language establishes the active target language for both workflows and updates the localized slogan.

The available languages appear in one centered horizontal row below the slogan. Each language is represented by a small circular flag. The active language remains fully saturated and receives a circular selection ring. Unselected flags remain fully interactive at approximately `60%` opacity.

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

Visual behavior:

- flag diameter: approximately `64–68px` on tablet and desktop;
- space between flags: approximately `16–20px`;
- active ring: `3px` using the application's muted `#3F6FAE` blue;
- ring offset: `3–4px`, leaving a small gap around the flag;
- inactive flags: approximately `60%` opacity, while the active flag remains at `100%`;
- hover and keyboard-focus states remain visible;
- every flag has an accessible language label even when visible text is omitted.

The proposed flag source is [HatScripts Circle Flags](https://github.com/HatScripts/circle-flags), a collection of circular SVG country and language flags released under the MIT License. The SVGs can be referenced during prototyping with paths such as:

```text
https://hatscripts.github.io/circle-flags/flags/fr.svg
https://hatscripts.github.io/circle-flags/flags/gb.svg
https://hatscripts.github.io/circle-flags/flags/de.svg
https://hatscripts.github.io/circle-flags/flags/hu.svg
https://hatscripts.github.io/circle-flags/flags/es.svg
https://hatscripts.github.io/circle-flags/flags/it.svg
https://hatscripts.github.io/circle-flags/flags/nl.svg
```

Production packages the SVG assets with the application instead of depending on an external URL at runtime.

## Primary learning actions

The two actions appear as equal visual choices. Each action consists of a large minimal icon, its label, one short description, and a touch target covering the complete icon-and-text area. The interface does not place heavy rectangular cards around them; the circular icon surfaces provide the primary visual structure.

The supporting lines are:

- **Read an article:** `Discover expressions in context`;
- **Create cards:** `Prepare cards for external use`.

### Read an article icon

The custom duotone SVG shows an open book with visible text lines and two pale-blue highlighted passages. The highlights connect the icon to expression discovery rather than representing only generic reading or stored books.

### Create cards icon

The custom duotone SVG shows a small stack of rounded vocabulary cards with text lines and a separate blue plus badge. It communicates both the card object and the creation action.

Both icons are maintained as inline SVG in [`start-page.html`](../img/html/start-page.html). They share the same primary stroke, lighter secondary strokes, rounded geometry, and visual weight without depending on an external icon package.

Icon treatment:

- size: approximately `115–125px` of visible icon artwork on tablet and desktop;
- primary strokes: muted `#3F6FAE` blue with lighter `#829FC3` details;
- pale-blue filled details provide emphasis without making the icons feel solid or heavy;
- surface: a subtle blue-gray gradient inside a circular background with a thin slate-gray border and soft shadow;
- labels: centered and placed approximately `20–24px` below the circular icon surfaces;
- descriptions: centered below the labels in `18px` regular gray text;
- both action areas have visible keyboard-focus and pressed states.

## Author and support note

The lower-right corner contains two footer lines:

> A project by Andras Szemes<br>
> buy me a coffee if you like it

Both lines use DM Sans Regular at the same size and weight. Neither is italicized or otherwise emphasized. They use the same secondary gray, approximately `#6B7280`, rather than the near-black used for primary labels.

The support line sits directly below the author line with compact spacing and can become a link when a support destination exists. The complete element remains secondary to the learning actions and does not appear as a large donation button.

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
