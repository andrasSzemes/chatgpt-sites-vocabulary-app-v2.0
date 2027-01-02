import { Activity } from "react";
import { useSearchParams } from "react-router";
import { GlobalStyle } from "./GlobalStyle";
import { languages } from "./data/languages";
import { useGenerationQueues } from "./hooks/useGenerationQueues";
import StartPage from "./pages/StartPage";
import TopicPage from "./pages/TopicPage";
import CardListPage from "./pages/CardListPage";
import LibraryPage from "./pages/LibraryPage";
import ReadingPage from "./pages/ReadingPage";

export default function App() {
  // Check for pending readings, cards and timed-out attempts on startup and every minute, regardless of the current page.
  useGenerationQueues();

  const [params] = useSearchParams();

  // Selected language
  const code = params.get("language");
  const language = languages.find(item => item.code === code)?.code;

  // Active view
  const showCards = params.get("activity") === "cards";
  const readingId = showCards ? null : params.get("reading");

  // Topic and language shared by the library, reader and card list
  const topicId = params.get("topic");
  const topicScope = language && topicId ? { language, topicId } : null;

  return (
    <>
      <GlobalStyle />
      <StartPage selectedLanguage={language} />
      {language && !topicId && <TopicPage language={language} showCards={showCards} />}
      {topicScope && showCards && <CardListPage key={`${language}/${topicId}`} {...topicScope} />}
      {topicScope && !showCards && (
        // Hiding the library preserves its filters and pauses its requests until the reader closes.
        <Activity key={`${language}/${topicId}`} mode={readingId ? "hidden" : "visible"}>
          <LibraryPage {...topicScope} />
        </Activity>
      )}
      {topicScope && readingId && (
        <ReadingPage key={`${language}/${topicId}/${readingId}`} {...topicScope} id={readingId} />
      )}
    </>
  );
}
