import { useEffect, useState } from "react";
import { removeHighlight, saveHighlight, type Highlight, type HighlightSource, type TextSelection } from "../api/cards";
import { correctionPeriodMs } from "../../appSettings";

export type HighlightError = { message: string; retry?: () => void };

export function useHighlights(
  source: HighlightSource,
  initial: Highlight[],
  setError: (error: HighlightError | null) => void,
) {
  const [highlights, setHighlights] = useState(initial);
  const [now, setNow] = useState(Date.now);

  // Only the next expiration needs a timer. Reopening the reading uses the saved timestamps.
  useEffect(() => {
    const expirations = highlights.map(item => item.created_at + correctionPeriodMs).filter(time => time > now);
    if (!expirations.length) return;
    const delay = Math.max(0, Math.min(...expirations) - Date.now());
    const timer = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [highlights, now]);

  // Background tabs can delay timers. Refresh the colors when the learner returns.
  useEffect(() => {
    if (!highlights.length) return;
    const refreshTime = () => setNow(Date.now());
    document.addEventListener("visibilitychange", refreshTime);
    return () => document.removeEventListener("visibilitychange", refreshTime);
  }, [highlights.length]);

  async function select(selection: TextSelection, cardId: string = crypto.randomUUID()) {
    setError(null);
    try {
      const saved = await saveHighlight(source, selection, cardId);
      if (saved === "invalid") {
        setError({ message: "Select a word or phrase within one paragraph and try again." });
        return;
      }
      if (saved === "stale") {
        const view = source.type === "reading" ? "reading" : "card list";
        setError({ message: `Reopen the ${view} to check your selections.` });
        return;
      }

      // Responses can arrive out of order. Draw newer selections over older ones.
      setHighlights(current => [...current, saved].sort((a, b) => a.created_at - b.created_at));
      setNow(Date.now());
    } catch {
      // A retry must reuse the ID if the server saved the card but its response was lost.
      setError({ message: "Could not save your selection.", retry: () => select(selection, cardId) });
    }
  }

  async function withdraw(item: Highlight) {
    setError(null);
    try {
      const outcome = await removeHighlight(source, item.card_id);
      if (outcome === "locked") {
        setError({ message: "This highlight is already final." });
        setNow(Date.now());
        return;
      }
      setHighlights(current => current.filter(row => row.card_id !== item.card_id));
    } catch {
      setError({ message: "Could not remove your selection. Tap it to try again." });
    }
  }

  function isInCorrectionPeriod(item: Highlight) {
    return now < item.created_at + correctionPeriodMs;
  }

  return { items: highlights, isInCorrectionPeriod, select, withdraw };
}
