type AbortableRequest<T> = {
  request: (signal: AbortSignal) => Promise<T>;
  onSuccess: (result: T) => void;
  onError: (error: unknown) => void;
};

export function runAbortable<T>({
  request,
  onSuccess,
  onError,
}: AbortableRequest<T>) {
  const controller = new AbortController();
  const { signal } = controller;

  async function run() {
    let result: T;

    try {
      result = await request(signal);
    } catch (error) {
      if (!signal.aborted) onError(error);
      return;
    }

    if (!signal.aborted) onSuccess(result);
  }

  run();
  return () => controller.abort();
}
