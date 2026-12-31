# Reading Library Visual Design

This document defines the visual presentation of the [Reading Library](../pages/03-library-page.md).

## Available-reading selection

The selector displays this instruction above the difficulty controls:

> Select one or more difficulty levels if you want to filter the list.

Each level with at least one available reading shows its count in a small blue circle on the lower-right edge of the button. Levels with no available readings show only the level. Each button’s accessible label includes the exact count.

The reading list fills the screen. The topic title and **X** use the same positions and sizes as the heading and close button on the [Topic Page](02-topic-page-visual.md). The instruction, difficulty filters, list heading, and **Prepare new readings** button stay in place while the titles scroll.

**Prepare new readings** sits at the bottom right and opens the [generation modal](04-reading-generation-visual.md).

### In-progress indicator

An in-progress reading displays a small muted-blue dot and the uppercase label **IN PROGRESS** before its CEFR chip. The indicator does not create another button or change the complete row's clickable area. The mockup shows this state on the first two readings.

### No available readings

When a topic has no available readings, the topic name stays at the top left. A centered message replaces the filters and reading list.

> No readings are available for this topic yet.

The **Prepare new readings** button appears as the primary action.
