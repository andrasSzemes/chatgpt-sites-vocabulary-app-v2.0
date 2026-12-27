# Start Page

<p align="center">
  <img
    src="../design/img/start-page-home-mockup.gif"
    alt="Seven flags moving in a circle as the highlighted language and slogan change every four seconds"
    width="500"
  >
</p>

## Choosing a language

Opening the app without a language code shows the Start Page with the French flag highlighted and the French slogan displayed. The flags move slowly around a circle. Every four seconds, the page highlights the next flag and displays the slogan in that language. Each language name stays horizontal below its flag.

Hovering over a flag or its name keeps that language highlighted. Each time the pointer leaves, the app waits four full seconds before highlighting the next language.

Tap any flag or its label to set the target language and open [**Choose a topic**](02-topic-page.md). Both activities use the selected language. [Refreshing the topic page](../development-decisions/start-page-navigation.md) keeps it open in the same language.

Opening Choose a topic pauses both the rotation and the automatic language cycle. When the learner returns with the X or the browser’s Back button, the flags resume from the same positions. The blue ring and slogan stay on the selected language for four seconds before advancing to the next language.

The application supports French, English, German, Hungarian, Spanish, Italian, and Dutch.
