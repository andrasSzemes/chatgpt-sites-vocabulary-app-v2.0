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

While topics load or refresh, [three blue dots](img/html/reading-manager.html#loading) appear in the center of the list. Each dot grows and shrinks in turn from left to right. The dots stay still when the learner prefers reduced motion.

A circular pencil button sits to the left of each topic title in both activities. Its blue icon and pale background distinguish it from the title and counts.

The **Add new topic** button stays below the scrollable list, aligned to the right. It matches **Prepare new readings** in size and style.

The [new topic modal](img/html/reading-manager.html#new-topic) uses the same overlay and close button as the reading generation modal. A single-line title sits above a six-row description field. The bottom-right **Add topic** button becomes active when the title contains text.

The [edit preview](img/html/reading-manager.html#edit-topic) shows **Edit topic** with the saved title and description. **Discard topic** sits on the left and **Save changes** on the right. The discard button uses the pale red fill and muted red text of **Clear new requests**. It turns gray when the [topic cannot be discarded](../pages/02-topic-page.md#discarding-a-topic). The form shows the reason above the buttons so the learner can read it on a touch screen.

The previews come from [the shared HTML mockup](img/html/reading-manager.html). Open [the card preview](img/html/reading-manager.html#cards) to see **Card list** selected.
