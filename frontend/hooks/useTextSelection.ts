import { useRef, type HTMLAttributes, type MouseEvent } from "react";
import type { Highlight } from "../api/cards";
import { caretAt, selectedExpression } from "../utils/selectedExpression";
import type { useHighlights } from "./useHighlights";

export function useTextSelection(
  selectionEnabled: boolean,
  highlights: ReturnType<typeof useHighlights>,
  onError: (message: string) => void,
) {
  // A drag ending on a mark can also fire a click. Only a tap should remove it.
  const dragged = useRef(false);
  const penStart = useRef<ReturnType<typeof caretAt>>(null);

  function captureSelection(root: HTMLElement) {
    if (!selectionEnabled) return;
    try {
      const selection = selectedExpression(root);
      if (!selection) return;
      dragged.current = true;
      highlights.select(selection);
    } catch (reason) {
      dragged.current = true;
      if (reason instanceof Error) onError(reason.message);
    }
  }

  const events: HTMLAttributes<HTMLElement> = {
    onPointerDown: event => {
      dragged.current = false;
      penStart.current = selectionEnabled && event.pointerType === "pen"
        ? caretAt(event.currentTarget, event.clientX, event.clientY) : null;
    },
    onPointerMove: event => {
      const start = penStart.current;
      if (!start || !event.buttons || event.pointerType !== "pen") return;
      const end = caretAt(event.currentTarget, event.clientX, event.clientY);
      if (end) window.getSelection()?.setBaseAndExtent(start.node, start.offset, end.node, end.offset);
    },
    onPointerCancel: () => { penStart.current = null; },
    onPointerUp: event => captureSelection(event.currentTarget),
    onTouchEnd: event => {
      const eventRoot = event.currentTarget;
      // Mobile selection handles can settle just after the finger is lifted.
      window.requestAnimationFrame(() => captureSelection(eventRoot));
    },
    onKeyUp: event => {
      if (event.key === "Shift") captureSelection(event.currentTarget);
    },
  };

  function removeOnTap(event: MouseEvent<HTMLElement>, highlight: Highlight) {
    if (!dragged.current || !event.detail) highlights.withdraw(highlight);
  }

  return { events, highlights, removeOnTap };
}
