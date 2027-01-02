import type { Translation } from "../api/readings";
import type { Highlight } from "../api/cards";

// Group sentences into paragraphs using the line breaks in the original reading.
export function readingParagraphs(text: string, translations: Translation[]) {
  const paragraphs: Translation[][] = [];
  let previousEnd = 0;
  for (const sentence of translations) {
    if (!paragraphs.length || text.slice(previousEnd, sentence.start).includes("\n")) paragraphs.push([]);
    paragraphs[paragraphs.length - 1].push(sentence);
    previousEnd = sentence.end;
  }
  return paragraphs;
}

// Cut at every boundary, then paint only the newest selection at each position.
export function sentenceParts(sentence: Pick<Translation, "start" | "end">, highlights: Highlight[]) {
  const { start, end } = sentence;
  const newestFirst = highlights.filter(item => item.start < end && item.end > start).reverse();
  const edges = new Set([start, end]);
  for (const item of newestFirst) {
    edges.add(Math.max(start, item.start));
    edges.add(Math.min(end, item.end));
  }

  const offsets = [...edges].sort((a, b) => a - b);
  const parts: { start: number; end: number; highlight?: Highlight }[] = [];
  for (let i = 1; i < offsets.length; i++) {
    const from = offsets[i - 1];
    const top = newestFirst.find(item => item.start <= from && from < item.end);
    const last = parts[parts.length - 1];
    if (last && last.highlight === top) last.end = offsets[i];
    else parts.push({ start: from, end: offsets[i], highlight: top });
  }
  return parts;
}
