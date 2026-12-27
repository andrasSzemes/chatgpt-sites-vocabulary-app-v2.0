// The previews use insertion order and a local timer in place of saved selections.
function enableHighlights(root, selector, { canSelect, canRemove = canSelect, onChange = () => {} }) {
  const sources = [...root.querySelectorAll(selector)];
  const layers = [];
  let suppressClick = false;

  function add(ranges, label, style) {
    const layer = { ranges, label, style };
    layers.push(layer);
    if (style === "is-pending") {
      layer.deadline = Date.now() + 60_000;
      layer.timer = setTimeout(() => {
        layer.style = "";
        refresh(ranges.keys());
      }, 60_000);
    }
  }

  function remove(layer) {
    if (!canRemove() || suppressClick || Date.now() >= layer.deadline) return;
    clearTimeout(layer.timer);
    const index = layers.indexOf(layer);
    if (index < 0) return;
    layers.splice(index, 1);
    refresh(layer.ranges.keys());
  }

  // Split at range boundaries so each character has only one tap target.
  // Removing a layer reveals the older ranges with their original deadlines.
  function render(source) {
    const text = source.textContent;
    const visible = layers.filter(layer => layer.ranges.has(source));
    const edges = new Set([0, text.length]);
    for (const layer of visible) {
      const { start, end } = layer.ranges.get(source);
      edges.add(start);
      edges.add(end);
    }
    const offsets = [...edges].sort((a, b) => a - b);
    const fragment = document.createDocumentFragment();
    let previous;
    for (let i = 1; i < offsets.length; i++) {
      const start = offsets[i - 1];
      const top = visible.findLast(layer => {
        const range = layer.ranges.get(source);
        return range.start <= start && start < range.end;
      });
      const part = text.slice(start, offsets[i]);
      if (!top) {
        fragment.append(part);
      } else if (top === previous) {
        fragment.lastChild.append(part);
      } else {
        const mark = document.createElement("mark");
        mark.textContent = part;
        mark.className = top.style;
        if (top.style !== "is-focus") mark.dataset.selection = "";
        if (top.style === "is-pending" && canRemove()) {
          mark.setAttribute("role", "button");
          mark.tabIndex = 0;
          mark.title = "Remove highlight: " + top.label;
          mark.setAttribute("aria-label", "Remove highlight: " + top.label);
          mark.onclick = () => remove(top);
        }
        fragment.append(mark);
      }
      previous = top;
    }
    source.replaceChildren(fragment);
  }

  function refresh(changed = sources) {
    for (const source of changed) render(source);
    onChange();
  }

  function offset(source, node, index) {
    const prefix = document.createRange();
    prefix.selectNodeContents(source);
    prefix.setEnd(node, index);
    return prefix.toString().length;
  }

  // Load the example highlights from the HTML before the first interaction.
  for (const source of sources) {
    for (const mark of source.querySelectorAll("mark")) {
      const start = offset(source, mark.firstChild, 0);
      const end = start + mark.textContent.length;
      add(new Map([[source, { start, end }]]), mark.textContent, mark.className);
    }
  }

  function highlightSelection(event) {
    if (!canSelect()) return;
    const selection = window.getSelection();
    const label = selection?.toString().trim();
    if (!label || !selection.rangeCount || !/[\p{L}\p{N}\p{S}]/u.test(label)) return;
    const range = selection.getRangeAt(0);
    const paragraph = range.startContainer.parentElement?.closest("p");
    if (!paragraph || !root.contains(paragraph) || !paragraph.contains(range.endContainer)) return;

    // A single selection may span several sentence elements within a paragraph.
    const ranges = new Map();
    for (const source of sources) {
      if (!range.intersectsNode(source)) continue;
      const start = source.contains(range.startContainer)
        ? offset(source, range.startContainer, range.startOffset) : 0;
      const end = source.contains(range.endContainer)
        ? offset(source, range.endContainer, range.endOffset) : source.textContent.length;
      if (end > start) ranges.set(source, { start, end });
    }
    if (!ranges.size) return;
    // Ignore the click that follows the drag which created this highlight.
    suppressClick = event.type === "pointerup";
    selection.removeAllRanges();
    add(ranges, label, "is-pending");
    refresh(ranges.keys());
  }

  root.addEventListener("pointerdown", () => { suppressClick = false; });
  root.addEventListener("pointerup", highlightSelection);
  root.addEventListener("keyup", highlightSelection);
  root.addEventListener("keydown", (event) => {
    if (event.target.matches("mark.is-pending[role=button]") && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      suppressClick = false;
      event.target.click();
    }
  });
  return () => refresh();
}
