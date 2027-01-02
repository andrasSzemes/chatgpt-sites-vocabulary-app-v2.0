import type { Highlight } from "./cards";
import type { LanguageCode } from "../data/languages";
import type { TopicTitleAndLanguage } from "./topics";
import type { Level } from "../data/levels";

export type ReadingSummary = {
  id: string;
  title: string;
  level: Level;
  in_progress: boolean;
};

export type Library = {
  topic: TopicTitleAndLanguage;
  readings: ReadingSummary[];
};

export type Inventory = { level: Level; available: number; generating: number }[];
export type Translation = { start: number; end: number; translation: string };
export type Article = {
  target_language: LanguageCode;
  title: string;
  level: Level;
  topic: string;
  text: string;
  translation_language: "hu" | "en";
  translations: Translation[];
  highlights: Highlight[];
};

function readingsUrl(topicId: string, path = "") {
  return `/api/topics/${encodeURIComponent(topicId)}/readings${path}`;
}

export const readingUrls = {
  connection: "/api/generation/readings",
  library: readingsUrl,
  inventory: (topicId: string) => readingsUrl(topicId, "/inventory"),
  article: (topicId: string, id: string) => readingsUrl(topicId, "/" + encodeURIComponent(id)),
};

export async function fetchReadingData<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Could not load readings.");
  return response.json();
}

export type ReadingRequest = { id: string; level: Level };

export async function requestReadings(topicId: string, readings: ReadingRequest[]) {
  const response = await fetch(readingsUrl(topicId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ readings }),
  });
  if (!response.ok) throw new Error("Could not request readings.");
}

export async function closeArticle(topicId: string, id: string, status: "discarded" | "finished") {
  const response = await fetch(readingUrls.article(topicId, id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new Error("Could not close the reading.");
}
