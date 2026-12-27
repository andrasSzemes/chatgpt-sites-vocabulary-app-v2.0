# Topic Page Visual Design

The [Topic Page](../pages/02-topic-page.md) uses the same layout for **Read an article** and **Card list**. The title and close button sit in one row with their centers at the same height.

Both activities show the same instruction below the title.

> Choose an activity to see the reading or card counts for each topic. Click a topic row to read an article or review the available cards.

The switch spans the width of the table. The switch and column headings stay fixed while the topic rows scroll. Counts sit directly below the center of each heading.

~~~text
TOPIC   FINISHED   PREPARING   AVAILABLE
~~~

| Column | Text color |
| --- | --- |
| **Finished** | Light gray |
| **Preparing** | Muted blue |
| **Available** | Dark gray |

A circular pencil button sits to the left of each topic title in both activities. Its blue icon and pale background distinguish it from the title and counts.

The **Add new topic** button stays below the scrollable list, aligned to the right. It matches **Prepare new readings** in size and style.

The [new topic modal](img/html/reading-manager.html#new-topic) uses the same overlay and close button as the reading generation modal. A single-line title sits above a six-row description field. The bottom-right **Add topic** button becomes active when the title contains text.

The [edit preview](img/html/reading-manager.html#edit-topic) shows the same form with the saved title and description. The heading reads **Edit topic** and the primary action reads **Save changes**.

The previews come from [the shared HTML mockup](img/html/reading-manager.html). Open [the card preview](img/html/reading-manager.html#cards) to see **Card list** selected.
