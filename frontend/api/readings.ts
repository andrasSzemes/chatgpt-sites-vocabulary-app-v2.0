import type { Highlight } from "./cards";
import type { LanguageCode } from "../data/languages";
import type { Level } from "../data/levels";

export type ReadingSummary = {
  id: string;
  title: string;
  level: Level;
  in_progress: boolean;
};

export type Library = {
  topic: { title: string };
  readings: ReadingSummary[];
};

export type Inventory = { level: Level; available: number; generating: number }[];
export type Translation = { start: number; end: number; translation: string };
export type Article = {
  title: string;
  level: Level;
  topic: string;
  text: string;
  translation_language: "hu" | "en";
  translations: Translation[];
  highlights: Highlight[];
};

export type ReadingScope = { topicId: string; language: LanguageCode };

function readingsUrl({ topicId, language }: ReadingScope, path = "") {
  return `/api/topics/${encodeURIComponent(topicId)}/readings${path}?language=${language}`;
}

export const readingUrls = {
  connection: "/api/generation/readings",
  library: readingsUrl,
  inventory: (scope: ReadingScope) => readingsUrl(scope, "/inventory"),
  article: (scope: ReadingScope, id: string) => readingsUrl(scope, "/" + encodeURIComponent(id)),
};

export async function fetchReadingData<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Could not load readings.");
  return response.json();
}

export type ReadingRequest = { id: string; level: Level };

export async function requestReadings(scope: ReadingScope, readings: ReadingRequest[]) {
  const response = await fetch(readingsUrl(scope), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ readings }),
  });
  if (!response.ok) throw new Error("Could not request readings.");
}

export async function checkReadingQueue() {
  try {
    await fetch("/api/generation/readings/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
  } catch {
    // The next minute or the next Work result will check the queue again.
  }
}

export async function closeArticle(scope: ReadingScope, id: string, status: "discarded" | "finished") {
  const response = await fetch(readingUrls.article(scope, id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new Error("Could not close the reading.");
}
