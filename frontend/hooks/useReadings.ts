import { useEffect, useState } from "react";
import {
  fetchReadingData, readingUrls, type Article, type Inventory, type Library,
} from "../api/readings";
import { runAbortable } from "../utils/runAbortable";

function useReadingData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    return runAbortable({
      request: signal => fetchReadingData<T>(url, signal),
      onSuccess: result => {
        setData(result);
        setFailed(false);
      },
      onError: () => setFailed(true),
    });
  }, [url]);

  return { data, failed };
}

export function useLibrary(topicId: string) {
  return useReadingData<Library>(readingUrls.library(topicId));
}

export function useInventory(topicId: string) {
  return useReadingData<Inventory>(readingUrls.inventory(topicId));
}

export function useArticle(topicId: string, id: string) {
  return useReadingData<Article>(readingUrls.article(topicId, id));
}

export function useReadingConnection() {
  return useReadingData<{ connected: boolean }>(readingUrls.connection);
}
