import type { LanguageCode } from "../data/languages";

type TopicCounts = {
  finished: number;
  preparing: number;
  available: number;
};

export type Topic = {
  id: string;
  title: string;
  description: string | null;
  readingCounts: TopicCounts;
  cardCounts: TopicCounts;
  discardBlocker: "reading" | "card" | null;
};

export async function loadTopics(language: LanguageCode): Promise<Topic[]> {
  const response = await fetch(`/api/topics?language=${language}`);
  if (!response.ok) throw new Error("Could not load topics.");
  return response.json();
}

export async function saveTopic(title: string, description: string, id?: string): Promise<void> {
  const response = await fetch(id ? `/api/topics/${id}` : "/api/topics", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, description }),
  });
  if (!response.ok) throw new Error("Could not save topic.");
}

export async function discardTopic(id: string) {
  const response = await fetch(`/api/topics/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) throw new Error("Could not discard topic.");
}
