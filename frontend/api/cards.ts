import type { LanguageCode } from "../data/languages";
import type { Level } from "../data/levels";

export type Card = {
  id: string;
  expression: string;
  level: Level | null;
  context: string | null;
  focusStart: number | null;
  focusEnd: number | null;
  expression_translation: string | null;
  context_translation: string | null;
  translation_language: "hu" | "en";
};

export type CardList = { topic: { title: string }; cards: Card[] };

export type ReadingSelection = {
  start: number;
  end: number;
  expression: string;
};

export type Highlight = ReadingSelection & {
  card_id: string;
  created_at: number;
};

export async function loadCardList(topicId: string, language: LanguageCode, signal: AbortSignal): Promise<CardList> {
  const params = new URLSearchParams({ topic_id: topicId, language });
  const response = await fetch("/api/cards?" + params, { signal });
  if (!response.ok) throw new Error("Could not load cards.");
  return response.json();
}

export async function saveHighlight(readingId: string, selection: ReadingSelection, cardId: string): Promise<Highlight | "invalid" | "stale"> {
  const request = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ card_id: cardId, source: { type: "reading", id: readingId, ...selection } }),
  };
  const response = await fetch("/api/cards", request);
  if (response.status === 422) return "invalid";
  if (response.status === 404 || response.status === 409) return "stale";
  if (!response.ok) throw new Error("Could not save your selection.");
  return response.json();
}

export async function removeHighlight(readingId: string, cardId: string) {
  const response = await fetch(`/api/cards/${encodeURIComponent(cardId)}?reading_id=${encodeURIComponent(readingId)}`, {
    method: "DELETE",
  });
  if (response.status === 409) return "locked";
  // The card may already be gone if the first response was lost.
  if (!response.ok && response.status !== 404) throw new Error("Could not remove your selection.");
  return "removed";
}
