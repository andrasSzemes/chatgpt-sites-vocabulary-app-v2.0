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
  const topicId = params.get("topic");
  const readingId = showCards ? null : params.get("reading");

  return (
    <>
      <GlobalStyle />
      <StartPage selectedLanguage={language} />
      {language && !topicId && <TopicPage key={language} language={language} showCards={showCards} />}
      {language && topicId && showCards && (
        <CardListPage key={topicId} topicId={topicId} returnLanguage={language} />
      )}
      {language && topicId && !showCards && (
        // Hiding the library preserves its filters and pauses its requests until the reader closes.
        <Activity key={topicId} mode={readingId ? "hidden" : "visible"}>
          <LibraryPage topicId={topicId} returnLanguage={language} />
        </Activity>
      )}
      {language && topicId && readingId && (
        <ReadingPage key={`${topicId}/${readingId}`} topicId={topicId} id={readingId} />
      )}
    </>
  );
}
