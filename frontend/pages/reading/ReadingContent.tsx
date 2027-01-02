import { useLayoutEffect, useMemo, useRef } from "react";
import type { Article, Translation } from "../../api/readings";
import { readingParagraphs } from "../../utils/readingText";
import type { useHighlights } from "../../hooks/useHighlights";
import { useTextSelection } from "../../hooks/useTextSelection";
import HighlightedText, { activateOnKeyDown } from "../HighlightedText";
import type { ReadingMode } from "./ReadingModes";
import { ReadingText } from "../ReadingPage.styles";

type ReadingContentProps = {
  article: Article;
  language: string;
  mode: ReadingMode;
  active: Translation | null;
  highlights: ReturnType<typeof useHighlights>;
  onError: (message: string) => void;
  disabled: boolean;
  onTranslate: (sentence: Translation) => void;
};

export default function ReadingContent({
  article, language, mode, active, highlights, disabled, onTranslate, onError,
}: ReadingContentProps) {
  const root = useRef<HTMLElement>(null);
  const selection = useTextSelection(mode === "highlight" && !disabled, highlights, onError);
  const paragraphs = useMemo(() => readingParagraphs(article.text, article.translations), [article]);

  useLayoutEffect(() => {
    // When the translation takes more space, keep its source sentence in the reading viewport.
    if (active) root.current?.querySelector('[data-translated="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <ReadingText
      ref={root}
      lang={language}
      data-mode={mode}
      {...selection.events}
    >
      {paragraphs.map(paragraph => (
        <p key={paragraph[0].start} data-start={paragraph[0].start}>
          {paragraph.map((sentence, index) => (
            <Sentence
              key={sentence.start}
              gap={index ? article.text.slice(paragraph[index - 1].end, sentence.start) : ""}
              text={article.text}
              sentence={sentence}
              selection={selection}
              disabled={disabled}
              selected={active === sentence}
              onTranslate={mode === "translate" ? () => onTranslate(sentence) : undefined}
            />
          ))}
        </p>
      ))}
    </ReadingText>
  );
}

type SentenceProps = {
  gap: string;
  text: string;
  sentence: Translation;
  selection: ReturnType<typeof useTextSelection>;
  disabled: boolean;
  selected: boolean;
  onTranslate?: () => void;
};

function Sentence({ gap, text, sentence, selection, disabled, selected, onTranslate }: SentenceProps) {
  // Gray marks have their own undo button. Only the surrounding text and blue marks translate.
  function translateText(content: React.ReactNode, start: number) {
    return (
      <span
        key={start}
        role="button"
        tabIndex={0}
        aria-expanded={selected}
        aria-controls={selected ? "sentence-translation" : undefined}
        onClick={onTranslate}
        onKeyDown={activateOnKeyDown}
      >
        {content}
      </span>
    );
  }

  return (
    <>
      {gap}
      <span data-translated={selected}>
        <HighlightedText
          text={text}
          range={sentence}
          selection={selection}
          disabled={disabled}
          renderText={onTranslate ? translateText : undefined}
        />
      </span>
    </>
  );
}
