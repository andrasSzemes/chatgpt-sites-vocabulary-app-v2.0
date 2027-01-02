import type { KeyboardEvent } from "react";
import type { useTextSelection } from "../hooks/useTextSelection";
import { sentenceParts } from "../utils/readingText";

type TextRange = { start: number; end: number };

type HighlightedTextProps = {
  text: string;
  range: TextRange;
  focus?: TextRange;
  selection: ReturnType<typeof useTextSelection>;
};

export function activateOnKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    event.currentTarget.click();
  }
}

export default function HighlightedText({ text, range, focus, selection }: HighlightedTextProps) {
  const { highlights, enabled, removeOnTap } = selection;

  return sentenceParts(range, highlights.items).map(({ start, end, highlight }) => {
    const part = text.slice(start, end);
    if (!highlight) {
      if (!focus || end <= focus.start || start >= focus.end) return part;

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

    const pending = highlights.isInCorrectionPeriod(highlight);
    if (!enabled || !pending) {
      return <mark key={start} data-pending={pending}>{part}</mark>;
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
