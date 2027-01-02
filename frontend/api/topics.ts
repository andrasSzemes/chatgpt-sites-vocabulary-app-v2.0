import type { LanguageCode } from "../data/languages";

type TopicCounts = {
  finished: number;
  preparing: number;
  available: number;
};

export type TopicTitleAndLanguage = { title: string; target_language: LanguageCode };

type TopicDetails = { title: string; description: string };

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

export function createTopic(language: LanguageCode, details: TopicDetails) {
  return saveTopic("/api/topics", "POST", { ...details, language });
}

export function updateTopic(id: string, details: TopicDetails) {
  return saveTopic(`/api/topics/${encodeURIComponent(id)}`, "PUT", details);
}

async function saveTopic(
  url: string,
  method: "POST" | "PUT",
  body: TopicDetails & { language?: LanguageCode },
) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Could not save topic.");
}

export async function discardTopic(id: string) {
  const response = await fetch(`/api/topics/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) throw new Error("Could not discard topic.");
}
