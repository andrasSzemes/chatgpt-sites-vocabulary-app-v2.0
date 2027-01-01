import type { ReadingSelection } from "../types";

export function sourceContext(text: string, selection: ReadingSelection) {
  const { start, end, expression } = selection;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start ||
      end > text.length || text.slice(start, end) !== expression) return null;

  // A range can start or end inside a two-unit character, which cannot be stored as valid text.
  if (/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(expression)) return null;
  const trimmed = expression.trim();
  if (!/[\p{L}\p{N}\p{S}]/u.test(trimmed) || /[\r\n\u2028\u2029]/.test(trimmed)) return null;

  const first = start + expression.length - expression.trimStart().length;
  const last = first + trimmed.length;
  // Offsets are UTF-16 indices, including when a word contains a supplementary character.
  const before = [...text.slice(0, first).matchAll(/\S+/gu)];
  const after = [...text.slice(last).matchAll(/\S+/gu)];
  const left = before.at(-50)?.index ?? 0;
  const right = after.length > 50 ? last + after[49].index + after[49][0].length : text.length;
  return {
    expression: trimmed,
    start: first,
    end: last,
    context: text.slice(left, right),
    focusStart: first - left,
    focusEnd: last - left,
  };
}
