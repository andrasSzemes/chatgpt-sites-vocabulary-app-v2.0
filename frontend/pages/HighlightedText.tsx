import type { KeyboardEvent, ReactNode } from "react";
import type { useTextSelection } from "../hooks/useTextSelection";
import { sentenceParts } from "../utils/readingText";

type TextRange = { start: number; end: number };

type HighlightedTextProps = {
  text: string;
  range: TextRange;
  focus?: TextRange;
  disabled?: boolean;
  renderText?: (content: ReactNode, start: number) => ReactNode;
  selection: ReturnType<typeof useTextSelection>;
};

export function activateOnKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    event.currentTarget.click();
  }
}

export default function HighlightedText({
  text, range, focus, selection, disabled = false, renderText,
}: HighlightedTextProps) {
  const { highlights, removeOnTap } = selection;

  return sentenceParts(range, highlights.items).map(({ start, end, highlight }) => {
    const part = text.slice(start, end);
    if (!highlight && focus && start < focus.end && end > focus.start) {
      // A newer selection may cover only part of the example's original expression.
      const left = Math.max(start, focus.start);
      const right = Math.min(end, focus.end);
      return (
        <span key={start}>
          {text.slice(start, left)}
          <mark>{text.slice(left, right)}</mark>
          {text.slice(right, end)}
        </span>
      );
    }

    if (!highlight) {
      return renderText ? renderText(part, start) : part;
    }

    const pending = highlights.isInCorrectionPeriod(highlight);
    if (!pending || disabled) {
      const mark = <mark key={start} data-pending={pending}>{part}</mark>;
      return renderText ? renderText(mark, start) : mark;
    }

    return (
      <mark
        key={start}
        data-pending="true"
        role="button"
        tabIndex={0}
        aria-label={`Remove highlight: ${highlight.expression}`}
        onClick={event => removeOnTap(event, highlight)}
        onKeyDown={activateOnKeyDown}
      >
        {part}
      </mark>
    );
  });
}
