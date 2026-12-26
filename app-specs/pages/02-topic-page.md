# Topic Page

<p align="center">
  <img src="../design/img/reading-manager.png" alt="Choose a topic with Read an article selected and reading counts by topic" width="36%">
  <img src="../design/img/reading-manager-cards.png" alt="Choose a topic with Card list selected and card counts by topic" width="36%">
</p>

**Choose a topic** opens after the learner selects a language on the [Start Page](01-start-page.md). It shows the readings and cards for that language by topic. **X** returns to the Start Page.

## Choosing an activity

Switching activities updates the counts for every topic. Click a topic row to open the selected activity.

- **Read an article** opens the [Reading Library](03-library-page.md) for the topic. If the list is empty, the learner can request new readings there.
- [**Card list**](05-card-list-page.md) opens the topic’s available cards with the saved difficulty filters.

Closing either view returns to **Choose a topic** with the same activity selected.

## Topic counts

Each row counts [readings](03-library-page.md#reading-statuses) or [cards](../02-version2.0-data-design.md#card-lifecycle) across all CEFR levels for the selected language and topic.

| Column | Read an article | Card list |
| --- | --- | --- |
| **Finished** | Readings marked `finished` | Cards saved with **Save to Anki** (`anki`) |
| **Preparing** | Readings waiting for generation or being generated | Cards waiting for generation or being generated |
| **Available** | Readings the learner can open or resume (`ai_completed`) | Cards ready for review (`ai_completed`) |

**Preparing** includes `ai_pending` and `ai_processing` records. A new selection counts immediately, including during the [60-second correction period](../content-generation/03-card-generation.md#when-generation-can-start). Regenerating a card returns it to **Preparing**. Records leave this count when generation succeeds or fails with `ai_failed`.

Under **Card list**, three available B1 cards for *maison* add three to both **Available** and the [B1 filter count](05-card-list-page.md#difficulty-filters).

### Loading and ordering topics

The app requests fresh counts on entry and when the learner returns from either activity. Because the learner usually leaves after choosing a topic, the app skips periodic polling.

The Worker groups readings and cards in D1 by topic for the selected language and returns the stored topic keys and counts. The frontend matches the keys to the full catalog and fills missing counts with `0`. Every topic stays visible, even when all three counts are zero.

**Read an article** and **Card list** both show topics alphabetically by display label (A–Z). Switching activities or refreshing the counts keeps every topic in the same row.

## Topic catalog

All supported languages share the same 18 language-exam topics. This helps the learner track progress by topic and see which areas still need practice.

The catalog lives in application code. Learners can choose from these topics. Adding, renaming, or removing one requires a code change. D1 needs no `topics` table or seed records.

Readings, cards, generation requests, and [application state](../03-application-state.md) share the stored keys. The frontend can translate the labels without changing those keys.

| Display label | Stored key |
| --- | --- |
| Personal Identity and Everyday Life | `personal_identity_and_everyday_life` |
| Family and Relationships | `family_and_relationships` |
| Home and Local Community | `home_and_local_community` |
| Education and Learning | `education_and_learning` |
| Work and Career | `work_and_career` |
| Food, Cooking and Eating Out | `food_cooking_and_eating_out` |
| Shopping and Consumer Choices | `shopping_and_consumer_choices` |
| Travel and Transport | `travel_and_transport` |
| Health and Well-being | `health_and_well_being` |
| Free Time, Hobbies and Sport | `free_time_hobbies_and_sport` |
| Culture, Arts and Traditions | `culture_arts_and_traditions` |
| Media and Communication | `media_and_communication` |
| Technology and Digital Life | `technology_and_digital_life` |
| Nature, Environment and Climate | `nature_environment_and_climate` |
| Society and Public Services | `society_and_public_services` |
| Money and Personal Finance | `money_and_personal_finance` |
| Science and Innovation | `science_and_innovation` |
| Current Affairs and Global Issues | `current_affairs_and_global_issues` |

## Visual design

See [Topic Page visual design](../design/03-topic-page-visual.md) for the switch, column layout, and scrolling behavior.
