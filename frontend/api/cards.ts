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

export type HighlightSource = { type: "reading" | "card"; id: string };
export type CardAction = "delete" | "regenerate" | "approve";

export type TextSelection = {
  start: number;
  end: number;
  expression: string;
};

export type Highlight = TextSelection & {
  card_id: string;
  created_at: number;
};

export async function loadCardList(topicId: string, language: LanguageCode, signal: AbortSignal): Promise<CardList> {
  const params = new URLSearchParams({ topic_id: topicId, language });
  const response = await fetch("/api/cards?" + params, { signal });
  if (!response.ok) throw new Error("Could not load cards.");
  return response.json();
}

export async function saveHighlight(source: HighlightSource, selection: TextSelection, cardId: string): Promise<Highlight | "invalid" | "stale"> {
  const request = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ card_id: cardId, source: { ...source, ...selection } }),
  };
  const response = await fetch("/api/cards", request);
  if (response.status === 422) return "invalid";
  if (response.status === 404 || response.status === 409) return "stale";
  if (!response.ok) throw new Error("Could not save your selection.");
  return response.json();
}

export async function removeHighlight(source: HighlightSource, cardId: string) {
  const key = source.type === "reading" ? "reading_id" : "source_card_id";
  const params = new URLSearchParams({ [key]: source.id });
  const response = await fetch(`/api/cards/${encodeURIComponent(cardId)}?${params}`, { method: "DELETE" });
  if (response.status === 409) return "locked";
  // The card may already be gone if the first response was lost.
  if (!response.ok && response.status !== 404) throw new Error("Could not remove your selection.");
  return "removed";
}

export async function applyCardAction(id: string, action: CardAction) {
  const cardId = encodeURIComponent(id);
  const response = action === "delete"
    ? await fetch(`/api/cards/completed/${cardId}`, { method: "DELETE" })
    : await fetch(`/api/cards/${cardId}/${action}`, { method: "POST" });
  if (!response.ok) throw new Error("Could not update this card.");
}
