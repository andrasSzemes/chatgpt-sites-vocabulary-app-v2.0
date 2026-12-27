# Start Page Visual Design

<p align="center">
  <img
    src="img/start-page-home-mockup.gif"
    alt="Seven flags moving in a circle as the highlighted language and slogan change every four seconds"
    width="500"
  >
</p>

This document defines the visual presentation of the [Start Page](../pages/01-start-page.md). The HTML and CSS mockup is the source of truth for exact implementation values.

## Typography

The start page uses [DM Sans](https://fonts.google.com/specimen/DM+Sans) as its single type family. Using one family keeps the interface visually consistent and reduces font loading without introducing a separate display or signature font.

| Element | DM Sans style |
| --- | --- |
| Localized slogan | Bold, `700` |
| Language names | Regular, `400` |
| Language prompt | Medium, `500` |
| `A project by Andras Szemes` | Regular, `400` |
| Support text | Regular, `400` |

When application code is initialized, the relevant web-font styles should include regular and bold weights:

```css
font-family: "DM Sans", sans-serif;
```

## Localized slogan

The final English slogan is:

> **One word a day makes a difference.**

The slogan follows the highlighted flag. Each translation expresses the same idea in the language shown.

| Language | Slogan |
| --- | --- |
| French | **Un mot par jour fait toute la différence.** |
| English | **One word a day makes a difference.** |
| German | **Ein Wort am Tag macht den Unterschied.** |
| Hungarian | **Napi egy szó is sokat számít.** |
| Spanish | **Una palabra al día marca la diferencia.** |
| Italian | **Una parola al giorno fa la differenza.** |
| Dutch | **Eén woord per dag maakt het verschil.** |

The blue ring starts on the French flag when the learner first opens the [Start Page](../pages/01-start-page.md).

## Language selector

The seven flags start at equal intervals around an invisible circle. French starts at the top. The other flags follow clockwise in the order below.

| Language | Flag code |
| --- | --- |
| French | `fr` |
| English | `gb` |
| German | `de` |
| Hungarian | `hu` |
| Spanish | `es` |
| Italian | `it` |
| Dutch | `nl` |

On the 1086 × 1448 canvas, the flag centers sit 244 px from the center of the layout. Each flag uses a 112 px inline SVG inside a 116 px touch target. The active flag has a 3 px blue ring at full opacity. Other flags use 60% opacity and brighten on hover or keyboard focus.

Each flag has a centered label 10 px below its touch target. The label uses the language’s own name in 16 px DM Sans Regular (`#6B7280`) at full opacity.

The instruction is centered below the flags in 30 px DM Sans Medium.

> Choose a language to get started.

Each flag and its label form one link. Keyboard focus adds an outer outline.

### Motion

Every four seconds, the blue ring moves to the next flag in clockwise order. The highlighted flag reaches full opacity and the previous one returns to 60%. The slogan switches languages at the same time. The cycle repeats after all seven languages.

Hovering over a flag or its label moves the blue ring to that flag and updates the slogan immediately. Hovering cancels the scheduled switch, even when the flag already has the ring. Each time the pointer leaves, the ring and slogan stay on that language for four full seconds before moving to the next flag clockwise. Returning to the flag during those four seconds cancels the countdown again.

When the learner opens Choose a topic, the app pauses the orbit at its current angle. On return, the flags continue from that angle. The blue ring and slogan resume their four-second cycle from the selected language.

The flags move very slowly clockwise at a constant speed. Each flag stays upright and its label stays horizontal underneath it. The slogan keeps its position above the circle. The prompt and footer stay in place.

The [HTML mockup](img/html/start-page.html) takes three minutes per revolution. The flags pause on hover or keyboard focus and resume from the same position. With reduced motion enabled, the flag positions stay fixed. The [static PNG](img/start-page-home-mockup.png) shows the starting positions.

The GIF loops after 168 seconds. One revolution spans six complete language cycles, so the flags and slogan return to their starting positions together. Each language stays highlighted for four seconds.

## Author and support note

The lower-right corner contains two footer lines:

> A project by Andras Szemes<br>
> buy me a coffee if you like it

Both lines use DM Sans Regular at the same size and weight. Neither is italicized or otherwise emphasized. They use the same secondary gray, approximately `#6B7280`, rather than the near-black used for primary labels.

The support line sits directly below the author line with compact spacing and can become a link when a support destination exists.
