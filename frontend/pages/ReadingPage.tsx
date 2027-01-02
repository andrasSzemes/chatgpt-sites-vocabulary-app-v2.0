import { useState, type MouseEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { closeArticle, type Article, type ReadingScope, type Translation } from "../api/readings";
import { useArticle } from "../hooks/useReadings";
import { useHighlights, type HighlightError } from "../hooks/useHighlights";
import CloseIcon from "../icons/CloseIcon";
import ReadingContent from "./reading/ReadingContent";
import ReadingModes, { type ReadingMode } from "./reading/ReadingModes";
import { CloseButton, Header, TopicLayout } from "./TopicPage.styles";
import { Hint, ReadingLayout, ReadingActions, ReadingHeader, ReadingScroll } from "./ReadingPage.styles";

type ReadingPageProps = ReadingScope & { id: string };

export default function ReadingPage({ language, topicId, id }: ReadingPageProps) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { data: article, failed } = useArticle({ language, topicId }, id);

  function closeReading() {
    if (state?.fromLibrary) {
      navigate(-1);
    } else {
      const next = new URLSearchParams(params);
      next.delete("reading");
      setParams(next, { replace: true });
    }
  }

  if (article && !failed) {
    return <Reader id={id} language={language} topicId={topicId} article={article} onClose={closeReading} />;
  }

  return (
    <TopicLayout lang="en">
      <Header>
        <h1>Reading</h1>
        <CloseButton type="button" aria-label="Return to the Reading Library" onClick={closeReading}>
          <CloseIcon />
        </CloseButton>
      </Header>
      {failed ? <p role="alert">This reading could not be opened.</p> : <p role="status">Loading reading…</p>}
    </TopicLayout>
  );
}

type ReaderProps = ReadingPageProps & { article: Article; onClose: () => void };

function Reader({ language, topicId, id, article, onClose }: ReaderProps) {
  // Component state
  const [mode, setMode] = useState<ReadingMode>("translate");
  const [sentence, setSentence] = useState<Translation | null>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<HighlightError | null>(null);

  // Highlight management and reading status
  const highlights = useHighlights({ type: "reading", id }, article.highlights, setError);
  const hasHighlights = highlights.items.length > 0;
  const status = hasHighlights ? "finished" : "discarded";

  // Display text
  const translationName = article.translation_language === "hu" ? "Hungarian" : "English";
  const label = hasHighlights ? "Finish reading" : "Discard article";

  function dismissFromMargin(event: MouseEvent<HTMLElement>) {
    if (event.target === event.currentTarget) setSentence(null);
  }

  function switchMode(nextMode: ReadingMode) {
    window.getSelection()?.removeAllRanges();
    setError(null);
    setSentence(null);
    setMode(nextMode);
  }

  async function complete() {
    if (closing) return;
    setError(null);
    setClosing(true);
    try {
      await closeArticle({ language, topicId }, id, status);
      onClose();
    } catch {
      setError({ message: "Could not update this reading. Close it and reopen it to check your selections." });
      setClosing(false);
    }
  }

  return (
    <ReadingLayout
      lang="en"
      onKeyDown={event => {
        if (event.key === "Escape" && sentence) setSentence(null);
      }}
      onClick={dismissFromMargin}
    >
      <ReadingHeader>
        <h1 lang={language}>{article.title}</h1>
        <CloseButton type="button" disabled={closing} aria-label="Return to the Reading Library" onClick={onClose}>
          <CloseIcon />
        </CloseButton>
        <p>{article.level}<span aria-hidden="true">·</span>{article.topic}</p>

        <ReadingModes mode={mode} onChange={switchMode} />
        {error ? (
          <Hint id="reading-hint" role="alert">
            {error.message}
            {error.retry && <button type="button" onClick={error.retry}>Try again</button>}
          </Hint>
        ) : (
          <Hint id="reading-hint" role="status">
            {mode === "highlight"
              ? "Highlight a word or phrase to create a card. Tap a gray highlight within 60 seconds to remove it."
              : `Tap a sentence to see it in ${translationName}. Tap the bubble or a side margin to hide it.`}
          </Hint>
        )}
      </ReadingHeader>

      <ReadingScroll aria-label="Reading text" onClick={dismissFromMargin}>
        <ReadingContent
          article={article}
          language={language}
          mode={mode}
          active={sentence}
          highlights={highlights}
          onError={message => setError({ message })}
          disabled={closing}
          onTranslate={selected => setSentence(selected === sentence ? null : selected)}
        />
      </ReadingScroll>

      <ReadingActions aria-label="Reading actions" aria-busy={closing}>
        {sentence ? (
          <button
            type="button"
            id="sentence-translation"
            data-action="translation"
            aria-label="Close translation"
            aria-describedby="translation-text"
            onClick={() => setSentence(null)}
          >
            <span lang={article.translation_language} id="translation-text" aria-live="polite">
              {sentence.translation}
            </span>
          </button>
        ) : (
          <button type="button" data-action={status} disabled={closing} onClick={complete}>
            {closing ? "Saving…" : label}
          </button>
        )}
      </ReadingActions>
    </ReadingLayout>
  );
}
