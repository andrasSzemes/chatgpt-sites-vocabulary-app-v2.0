import { useLayoutEffect, useMemo, useRef, type KeyboardEvent } from "react";
import type { Article, Translation } from "../../api/readings";
import { readingParagraphs, sentenceParts } from "../../utils/readingText";
import type { useHighlights } from "../../hooks/useHighlights";
import { caretAt, selectedExpression } from "../../utils/selectedExpression";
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

function activate(event: KeyboardEvent<HTMLElement>) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    event.currentTarget.click();
  }
}

export default function ReadingContent({
  article, language, mode, active, highlights, disabled, onTranslate, onError,
}: ReadingContentProps) {
  const root = useRef<HTMLElement>(null);
  // A drag ending on a mark can also fire a click. Only a tap should remove it.
  const dragged = useRef(false);
  const penStart = useRef<ReturnType<typeof caretAt>>(null);
  const paragraphs = useMemo(() => readingParagraphs(article.text, article.translations), [article]);

  useLayoutEffect(() => {
    // When the translation takes more space, keep its source sentence in the reading viewport.
    if (active) root.current?.querySelector('[aria-expanded="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function captureSelection() {
    if (mode !== "highlight" || disabled || !root.current) return;
    try {
      const selection = selectedExpression(root.current);
      if (!selection) return;
      dragged.current = true;
      highlights.select(selection);
    } catch (reason) {
      dragged.current = true;
      if (reason instanceof Error) onError(reason.message);
    }
  }

  function sentenceText(sentence: Translation) {
    return sentenceParts(sentence, highlights.items).map(({ start, end, highlight }) => {
      const text = article.text.slice(start, end);
      if (!highlight) return text;
      const pending = highlights.isInCorrectionPeriod(highlight);
      const removable = mode === "highlight" && pending && !disabled;
      return (
        <mark
          key={start}
          data-pending={pending}
          role={removable ? "button" : undefined}
          tabIndex={removable ? 0 : undefined}
          aria-label={removable ? `Remove highlight: ${highlight.expression}` : undefined}
          onClick={removable ? event => {
            if (!dragged.current || !event.detail) highlights.withdraw(highlight);
          } : undefined}
          onKeyDown={removable ? activate : undefined}
        >
          {text}
        </mark>
      );
    });
  }

  return (
    <ReadingText
      ref={root}
      lang={language}
      data-mode={mode}
      onPointerDown={event => {
        dragged.current = false;
        penStart.current = mode === "highlight" && event.pointerType === "pen"
          ? caretAt(event.currentTarget, event.clientX, event.clientY) : null;
      }}
      onPointerMove={event => {
        const start = penStart.current;
        if (!start || !event.buttons || event.pointerType !== "pen") return;
        const end = caretAt(event.currentTarget, event.clientX, event.clientY);
        if (end) window.getSelection()?.setBaseAndExtent(start.node, start.offset, end.node, end.offset);
      }}
      onPointerCancel={() => { penStart.current = null; }}
      onPointerUp={captureSelection}
      onTouchEnd={() => {
        // Mobile selection handles can settle just after the finger is lifted.
        window.requestAnimationFrame(captureSelection);
      }}
      onKeyUp={event => {
        if (event.key === "Shift") captureSelection();
      }}
    >
      {paragraphs.map(paragraph => (
        <p key={paragraph[0].start} data-start={paragraph[0].start}>
          {paragraph.map((sentence, index) => (
            <Sentence
              key={sentence.start}
              gap={index ? article.text.slice(paragraph[index - 1].end, sentence.start) : ""}
              mode={mode}
              selected={active === sentence}
              onTranslate={() => onTranslate(sentence)}
            >
              {sentenceText(sentence)}
            </Sentence>
          ))}
        </p>
      ))}
    </ReadingText>
  );
}

type SentenceProps = {
  gap: string;
  mode: ReadingMode;
  selected: boolean;
  onTranslate: () => void;
  children: React.ReactNode;
};

function Sentence({ gap, mode, selected, onTranslate, children }: SentenceProps) {
  if (mode === "highlight") {
    return (
      <>
        {gap}
        <span>{children}</span>
      </>
    );
  }

  return (
    <>
      {gap}
      <span
        role="button"
        tabIndex={0}
        aria-expanded={selected}
        aria-controls={selected ? "sentence-translation" : undefined}
        onClick={onTranslate}
        onKeyDown={activate}
      >
        {children}
      </span>
    </>
  );
}
