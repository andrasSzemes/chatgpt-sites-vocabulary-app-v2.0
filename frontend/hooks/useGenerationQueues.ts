import { useEffect } from "react";

const GENERATION_CHECK_INTERVAL_MS = 60_000;

async function checkGenerationQueues() {
  try {
    await fetch("/api/generation/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
  } catch {
    // The next minute or the next Work result will check the queue again.
  }
}

export function useGenerationQueues() {
  useEffect(() => {
    checkGenerationQueues();
    const timer = window.setInterval(
      checkGenerationQueues,
      GENERATION_CHECK_INTERVAL_MS
    );
    return () => window.clearInterval(timer);
  }, []);
}
