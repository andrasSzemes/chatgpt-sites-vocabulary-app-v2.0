# Reading Library Visual Design

This document defines the visual presentation of the [Reading Library and Generation Requests](../02a-reading-library.md) flow.

## Topic overview

The topic overview uses this column order:

```text
TOPIC   FINISHED   AVAILABLE
```

**FINISHED** uses a lighter gray than **AVAILABLE**. The available count receives stronger visual emphasis because it represents content that can be opened now.

The overview displays one instruction:

> Select a topic to read an article.

## Available-reading selection

The selector displays this instruction above the difficulty controls:

> Select one or more difficulty levels if you want to filter the list.

The modal never fills the complete screen. Its top and bottom margins are at least as large as its left and right margins. The topic name, instruction, difficulty filters, list heading, and bottom action remain fixed; only the reading-title list becomes scrollable when its content no longer fits.

The **Prepare new readings** button remains visible at the bottom right of the modal even when readings are available. Reserving this fixed action area may reduce the number of simultaneously visible titles by approximately one row, which is preferred over requiring the learner to scroll to reach the action.

### In-progress indicator

An in-progress reading displays a small muted-blue dot and the uppercase label **IN PROGRESS** before its CEFR chip. The indicator does not create another button or change the complete row's clickable area. The mockup shows this state on the first two readings.

### No available readings

When a topic has no available readings, the modal keeps only the **READING LIBRARY** heading and topic name. It does not show the difficulty-level instruction, CEFR filters, **READING** heading, or an empty list.

The remaining content is centered and displays:

> No readings are available for this topic yet.

The **Prepare new readings** button appears as the primary action.

## Per-topic generation inventory

The inventory appears as a compact modal over the Available Readings view, which remains visible underneath it. The topic name appears above six CEFR columns covering `A1` through `C2`.

The **Available** and **Generating** values form two rows inside the inventory border. One generation button is aligned below each CEFR column outside that border, keeping the stored counts visually separate from the pending request.

Before a level is incremented:

- every level shows a plain **+**;
- **Clear new requests** is hidden;
- **Generate readings** is visible but disabled.

After one or more readings have been added:

- each selected level displays its pending quantity, such as `+1`, `+2`, or `+3`;
- the reddish **Clear new requests** action becomes visible;
- the primary generation action becomes enabled and includes the total, such as **Generate 6 readings**.
