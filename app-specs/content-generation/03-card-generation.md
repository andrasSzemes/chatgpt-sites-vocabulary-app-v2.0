# Card Generation

<p align="center">
  <img src="../design/img/create-cards-view.png" alt="Card list with pale yellow focus expressions, a removable gray selection on the first card and a blue selection ready for generation on the second" width="36%">
</p>

Selecting a word or phrase in a [reading](../pages/04-reading-page.md#selecting-expressions) or a [card example](../pages/05-card-list-page.md#selecting-expressions) creates a new card. In a reading, switch to **Highlight** mode to select expressions. Each selection has its own 60-second correction period. Both views use the same generation queue.

## Selecting an expression

The server trims leading and trailing whitespace and adjusts the selection offsets to match. It rejects empty selections, selections containing only punctuation and whitespace, and selections that span more than one paragraph.

A selection can overlap another highlight or fall entirely inside it. Each selection creates its own card and has its own 60-second correction period. Removing one highlight leaves the others intact.

The server saves the selected text and its [surrounding context](../02-version2.0-data-design.md#source-context-snapshot) in a new `ai_pending` card. It returns the card’s `id` and `created_at`. The client keeps the ID as `card_id` and uses `created_at` to determine the highlight color.

If the app sends the same selection twice, both requests use the same [card ID](../02-version2.0-data-design.md#source-context-snapshot). The server creates only one card and one highlight for that action. Selecting the same expression in another sentence creates a separate card.

The UI waits for the server to confirm the save before showing the highlight. This brief delay ensures the client has the card ID needed to undo the selection as soon as the highlight appears.

## Topic and source meaning

A new card inherits `topic_id` from the reading or card where the learner selected the expression. Selecting a phrase in that new card passes the same topic ID to the next card.

The [topic guidance](01-automatic-ai-generation-flow.md#topic-input) helps Work choose a setting for the example sentence. The original source context determines the meaning and translation of the selected expression. If the two conflict, Work preserves the meaning from the source.

## Highlight colors

| Highlight | Meaning |
| --- | --- |
| Gray (`#E4E8ED`) | The learner can tap the selection to remove it during the first 60 seconds. |
| Blue (`#CFE0F5`) | The selection is final and the card is eligible for generation. |
| Pale yellow (`#F6E8BD`) | The current card’s own expression stays highlighted in its example sentence. |

A short status label or interaction feedback also tells the learner whether they can remove a selection.

## Removing a selection

When the learner taps a gray highlight, the server checks that the new card is still `ai_pending` and less than 60 seconds old. If both conditions hold, the server deletes the new card row. The UI removes the highlight only after the server confirms deletion. If the correction period has expired, the highlight stays visible in blue.

In a reading, the same operation removes the matching [saved highlight](../pages/04-reading-page.md#saved-highlight-persistence). In the card list, the original card stays intact.

## When generation can start

The server measures the 60 seconds from the new card’s `created_at`. The timer continues even when the learner closes the view or turns off the pencil.

At 60 seconds, the highlight turns blue. The learner can no longer withdraw the selection, even if the job has yet to start. It stays `ai_pending` until the [background job](01-automatic-ai-generation-flow.md#claiming-work) picks it up in a batch. It then moves to `ai_processing`. Both states count toward [**Preparing**](../pages/02-topic-page.md#topic-counts).

Once generation succeeds, the card becomes available in **Card list** for its topic and difficulty level.
