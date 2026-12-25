# Reading Library Visual Design

This document defines the visual presentation of the [Reading Library](../03-reading-library.md).

## Topic overview

Both activities use **Choose a topic** as the page title. The title and close button are vertically centered in the same row.

The **Read an article** and **Create cards** switch spans the width of the table above its column headings. The switch and headings stay in place while the topic rows scroll.

```text
TOPIC   FINISHED   PREPARING   AVAILABLE
```

Each count is centered under its heading. **Finished** uses light gray, **Preparing** uses muted blue, and **Available** uses dark gray. Switching activities updates the counts in place.

Both activities share the same description below the title. The entire topic row is clickable, including its counts.

> Choose an activity to see the reading or card counts for each topic. Click a topic row to browse articles and highlight useful expressions, or to create cards from saved expressions.

## Available-reading selection

The selector displays this instruction above the difficulty controls:

> Select one or more difficulty levels if you want to filter the list.

Each level button shows the available reading count in a small blue circle on its lower-right edge, matching the [Create Cards filters](../06-create-cards-flow.md#difficulty-filters). When exactly one reading is available at a level, the button shows just the level. Its accessible label still includes the count.

The modal never fills the complete screen. Its top and bottom margins are at least as large as its left and right margins. The topic name, instruction, difficulty filters, list heading, and bottom action remain fixed; only the reading-title list becomes scrollable when its content no longer fits.

The **Prepare new readings** button remains visible at the bottom right of the modal even when readings are available. Reserving this fixed action area may reduce the number of simultaneously visible titles by approximately one row, which is preferred over requiring the learner to scroll to reach the action.

### In-progress indicator

An in-progress reading displays a small muted-blue dot and the uppercase label **IN PROGRESS** before its CEFR chip. The indicator does not create another button or change the complete row's clickable area. The mockup shows this state on the first two readings.

### No available readings

When a topic has no available readings, the topic name stays at the top left. A centered message replaces the filters and reading list.

> No readings are available for this topic yet.

The **Prepare new readings** button appears as the primary action.
