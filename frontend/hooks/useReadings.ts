import { useEffect, useState } from "react";
import {
  checkReadingQueue, fetchReadingData, readingUrls, type Article, type Inventory, type Library, type ReadingScope,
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

export function useLibrary(scope: ReadingScope) {
  return useReadingData<Library>(readingUrls.library(scope));
}

export function useInventory(scope: ReadingScope) {
  return useReadingData<Inventory>(readingUrls.inventory(scope));
}

export function useArticle(scope: ReadingScope, id: string) {
  return useReadingData<Article>(readingUrls.article(scope, id));
}

export function useReadingConnection() {
  return useReadingData<{ connected: boolean }>(readingUrls.connection);
}

export function useReadingQueue() {
  useEffect(() => {
    // Work results also trigger the next batch after the tab closes.
    checkReadingQueue();
    const timer = window.setInterval(checkReadingQueue, 60_000);
    return () => window.clearInterval(timer);
  }, []);
}
