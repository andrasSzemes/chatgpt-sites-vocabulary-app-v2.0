import { Activity } from "react";
import { useSearchParams } from "react-router";
import { GlobalStyle } from "./GlobalStyle";
import { languages } from "./data/languages";
import { useGenerationQueues } from "./hooks/useGenerationQueues";
import StartPage from "./pages/StartPage";
import TopicPage from "./pages/TopicPage";
import LibraryPage from "./pages/LibraryPage";
import ReadingPage from "./pages/ReadingPage";

export default function App() {
  // Check for pending readings, cards and timed-out attempts on startup and every minute, regardless of the current page.
  useGenerationQueues();

  const [params] = useSearchParams();
  const code = params.get("language");
  const language = languages.find(item => item.code === code)?.code;
  const topicId = params.get("topic");
  const readingId = params.get("reading");
  const scope = language && topicId ? { language, topicId } : null;

  return (
    <>
      <GlobalStyle />
      <StartPage selectedLanguage={language} />
      {language && !topicId && <TopicPage language={language} />}
      {scope && (
        // Hiding the library preserves its filters and pauses its requests until the reader closes.
        <Activity key={`${language}/${topicId}`} mode={readingId ? "hidden" : "visible"}>
          <LibraryPage {...scope} />
        </Activity>
      )}
      {scope && readingId && (
        <ReadingPage key={`${language}/${topicId}/${readingId}`} {...scope} id={readingId} />
      )}
    </>
  );
}
