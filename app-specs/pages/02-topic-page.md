# Topic Page

<p align="center">
  <img src="../design/img/reading-manager.png" alt="Choose a topic with Read an article selected and reading counts by topic" width="32%">
  <img src="../design/img/reading-manager-cards.png" alt="Choose a topic with Card list selected and card counts by topic" width="32%">
  <img src="../design/img/reading-manager-loading.gif" alt="Three blue dots pulse from left to right while topics load" width="32%">
</p>

<p align="center">
  <img src="../design/img/reading-manager-new-topic.png" alt="Add new topic with a single-line title and an optional multiline description" width="32%">
  <img src="../design/img/reading-manager-edit-topic.png" alt="Edit topic with the saved title and description for Food, Cooking and Eating Out" width="32%">
</p>

**Choose a topic** opens after the learner selects a language on the [Start Page](01-start-page.md). It shows the readings and cards for that language by topic. **X** returns to the Start Page.

## Choosing an activity

Switching activities updates the counts for every topic. Click a topic row to open the selected activity.

- **Read an article** opens the [Reading Library](03-library-page.md) for the topic. If the list is empty, the learner can request new readings there.
- [**Card list**](05-card-list-page.md) opens the topic’s available cards at every difficulty level.

Closing either view returns to **Choose a topic** with the same activity selected.

## Creating and editing topics

Each language starts with an empty list. **Read an article** and **Card list** use the same topics for that language.

In either activity, select **Add new topic** on **Choose a topic** to open an empty form. Select the pencil beside a topic to open **Edit topic** with the saved title and description.

| Field | Purpose |
| --- | --- |
| **Title** | Required single-line name shown in the topic list and both activities. |
| **Description** | Optional multiline guidance for the subject, situations, and vocabulary in new readings and card examples. |

Enter a title to enable **Add topic**. Select **Save changes** to update the title or description. Saving refreshes both activities. New topics appear with all counts at zero. Editing a topic updates its title and description in both activities for the selected language. The readings, cards, and progress stay with the topic. Closing the modal without saving leaves the catalog unchanged.

For example, the learner can track three books in a series separately by creating one topic per book. Each topic has its own generation guidance and counts.

### Discarding a topic

Select the pencil icon and choose **Discard topic**. An empty topic can be discarded. If it has readings, all of them must be `finished` or `discarded`. Linked cards also prevent deletion. When the button is disabled, the form explains why.

Confirming permanently deletes the topic and its readings.

**Cancel** or **Escape** returns to the form with unsaved edits intact.

## Topic counts

Each row counts [readings](03-library-page.md#reading-statuses) or [cards](../02-version2.0-data-design.md#card-lifecycle) across all CEFR levels for the selected language and topic.

| Column | Read an article | Card list |
| --- | --- | --- |
| **Finished** | Readings marked `finished` | Cards approved for Anki (`anki_ready` or `anki_saved`) |
| **Preparing** | Readings waiting for generation or being generated | Cards waiting for generation or being generated |
| **Available** | Readings the learner can open or resume (`ai_completed`) | Cards ready for review (`ai_completed`) |

**Finished** counts each card once when the learner approves it. The later [save confirmation](../02-version2.0-data-design.md#saving-cards-to-anki) leaves the count unchanged.

**Preparing** includes `ai_pending` and `ai_processing` records. A new selection counts immediately, including during the [60-second correction period](../content-generation/03-card-generation.md#when-generation-can-start). Regenerating a card returns it to **Preparing**. Records leave this count when generation succeeds or fails with `ai_failed`.

Under **Card list**, three available B1 cards for *maison* add three to both **Available** and the [B1 filter count](05-card-list-page.md#difficulty-filters).

### Loading and ordering topics

The app loads the counts when the learner opens the page, saves a topic, or returns from either activity. Visits are usually brief, so the app skips periodic polling.

The Worker selects topics by `topics.target_language`. It counts readings and cards separately by `topic_id` and shows `0` for missing counts. Empty topics stay visible in their language.

Both activities show the most recently created or edited topic first. Topics with the same timestamp are sorted by title (A–Z), then by ID. Switching activities or refreshing counts keeps the order stable.

## Topic catalog

Each topic belongs to one target language. A French and a German topic can share a title. Each has its own ID, description, counts, and reading history.

The client sends the selected language when listing topics and when creating a topic. The server validates the language and stores it on creation. Editing a topic preserves its language. All later requests identify the topic by ID.

### Topics table

```sql
CREATE TABLE topics (
  id TEXT PRIMARY KEY NOT NULL,
  target_language TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
```

The server generates a [UUID v4](../02-version2.0-data-design.md#entity-ids) for each new topic and sets `created_at` and `updated_at` to the same value in [Unix milliseconds](../02-version2.0-data-design.md#timestamps) on creation. It updates `updated_at` when the title or description changes. It trims the title, rejects an empty title, and stores a blank description as `NULL`.

[Readings](03-library-page.md#readings-table) and [cards](../02-version2.0-data-design.md#first-pass-d1-schema) each store a required `topic_id` referencing `topics.id`. Views look up the current title by ID. The Worker reads the [generation guidance](../content-generation/01-automatic-ai-generation-flow.md#topic-input) when it builds a batch.

## Visual design

The previews show both activities and the forms for creating and editing a topic, while [Topic Page visual design](../design/02-topic-page-visual.md) describes the activity switch, column layout, and scrolling behavior.
