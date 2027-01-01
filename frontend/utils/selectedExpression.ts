// Range.toString() counts UTF-16 units through nested sentence spans and marks.
// Browser-rendered paragraph spacing is absent, so start at the stored paragraph offset.
export function selectedExpression(root: HTMLElement) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;

  const startElement = range.startContainer.nodeType === Node.TEXT_NODE
    ? range.startContainer.parentElement : range.startContainer as Element;
  const paragraph = startElement?.closest("p");
  const expression = range.toString();
  if (!expression.trim()) return;
  selection.removeAllRanges();
  if (!paragraph?.contains(range.endContainer)) {
    throw new Error("Select an expression within one paragraph.");
  }
  if (!/[\p{L}\p{N}\p{S}]/u.test(expression)) {
    throw new Error("Include a word in your selection.");
  }
  const prefix = range.cloneRange();
  prefix.selectNodeContents(paragraph);
  prefix.setEnd(range.startContainer, range.startOffset);
  const start = Number(paragraph.dataset.start) + prefix.toString().length;
  return { start, end: start + expression.length, expression };
}

// Pencil input may report only coordinates, without a native text selection.
export function caretAt(root: HTMLElement, x: number, y: number) {
  const position = document.caretPositionFromPoint?.(x, y);
  if (position && root.contains(position.offsetNode)) {
    return { node: position.offsetNode, offset: position.offset };
  }

  // Safari supports the older Range API.
  const range = document.caretRangeFromPoint?.(x, y);
  if (range && root.contains(range.startContainer)) {
    return { node: range.startContainer, offset: range.startOffset };
  }
  return null;
}
