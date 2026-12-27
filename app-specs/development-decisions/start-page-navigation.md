# Start Page navigation

## Decision

React Router handles navigation between the [Start Page](../pages/01-start-page.md) and [Choose a topic](../pages/02-topic-page.md). The app reads the selected language from the URL so the learner can refresh the topic page and continue in the same language.

## Options considered

| Option | What happens on refresh? | How does navigation work? |
| --- | --- | --- |
| Browser History API | The app reads the language from the URL and reopens the topic page. | The app writes history entries and listens for `popstate` to keep React state in sync with the URL. |
| React Router | The app reads the language from the URL and reopens the topic page. | The router tracks URL changes and handles navigation. The app decides which page to show. |
| React state only | Refreshing clears the selection and opens the Start Page. | Selecting a language updates local state. **X** clears it. Browser Back and Forward skip this view change. |

Both URL-based options keep the learner on the topic page after a refresh. We chose React Router to delegate history management to a dedicated library. Back and Forward support is a secondary benefit.

## Navigation rules

- A language link opens the topic page with the language code in the URL. For example, selecting Hungarian opens `/?language=hu`.
- If the language code is missing or unsupported, the app opens the Start Page.
- **X** returns to the Start Page. If the learner opened the topic page directly from a link, **X** replaces that entry with the Start Page so the learner stays in the app.

The Start Page stays mounted while the topic page is open. This preserves the [flag positions and highlighted language](../pages/01-start-page.md#choosing-a-language) when the learner returns. After a full reload, the app restores the topic page from the URL. Closing it highlights the language from the link. The flags start at their initial positions because a reload restarts the animation.
