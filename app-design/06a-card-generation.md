# Card Generation

<p align="center">
  <img src="img/create-cards-view.png" alt="Create Cards with pale yellow focus expressions, a removable gray selection on the first card and a blue selection ready for generation on the second" width="36%">
</p>

Selecting a word or phrase in a [reading](05-reading-flow.md#selecting-expressions) or a [card example](06-create-cards-flow.md#selecting-expressions) creates a new card. Each selection has its own 60-second correction period. Both views use the same generation queue.

## Selecting an expression

The server saves the selected text and its [surrounding context](09-version-2-data-design.md#source-context-snapshot) in a new `ai_pending` card. It returns the card’s `id` and `created_at`. The client keeps the ID as `card_id` and uses `created_at` to determine the highlight color.

The UI waits for the server to confirm the save before showing the highlight. This brief delay ensures the client has the card ID needed to undo the selection as soon as the highlight appears.

## Highlight colors

| Highlight | Meaning |
| --- | --- |
| Gray (`#E4E8ED`) | The learner can tap the selection to remove it during the first 60 seconds. |
| Blue (`#CFE0F5`) | The selection is final and the card is eligible for generation. |
| Pale yellow (`#F6E8BD`) | The current card’s own expression stays highlighted in its example sentence. |

A short status label or interaction feedback also tells the learner whether they can remove a selection.

## Removing a selection

When the learner taps a gray highlight, the server checks that the new card is still `ai_pending` and less than 60 seconds old. If both conditions hold, the server deletes the new card row. The UI removes the highlight only after the server confirms deletion. If the correction period has expired, the highlight stays visible in blue.

In a reading, the same operation removes the matching [saved highlight](05-reading-flow.md#saved-highlight-persistence). In Create Cards, the original card stays intact.

## When generation can start

The server measures the 60 seconds from the new card’s `created_at`. The timer continues even when the learner closes the view or turns off the pencil.

At 60 seconds, the highlight turns blue. The learner can no longer withdraw the selection, even if the job has yet to start. It stays `ai_pending` until the [background job](08-automatic-ai-generation-flow.md#claiming-work) picks it up in a batch. It then moves to `ai_processing`. The [topic overview](06-create-cards-flow.md#choosing-a-topic) counts both states under **Preparing**.

Once generation succeeds, the card becomes available in **Create cards** for its topic and difficulty level.
