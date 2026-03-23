export type FetchJsonOptions = {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
  signal?: AbortSignal;
};

const isRetriableStatus = (status: number): boolean => {
  return status === 408 || status === 425 || status === 429 || status >= 500;
};

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const toErrorMessage = (status: number, fallback: string): string => {
  if (status === 429) return "Rate limit reached. Please retry shortly.";
  if (status >= 500) return "Server error. Please retry.";
  return fallback;
};

type FetchJsonResult<T> = {
  payload: T | null;
  status: number;
  ok: boolean;
};

const fetchJsonOnce = async <T>(
  url: string,
  init: RequestInit,
  options: Required<Omit<FetchJsonOptions, "signal">> & { signal?: AbortSignal },
): Promise<FetchJsonResult<T>> => {
  const timeoutController = new AbortController();
  const timeout = setTimeout(() => timeoutController.abort(), options.timeoutMs);
  const externalSignal = options.signal;
  const handleAbort = () => timeoutController.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      timeoutController.abort();
    } else {
      externalSignal.addEventListener("abort", handleAbort, { once: true });
    }
  }

  try {
    const response = await fetch(url, {
      ...init,
      signal: timeoutController.signal,
    });

    const text = await response.text();
    let payload: T | null = null;
    if (text.trim().length > 0) {
      try {
        payload = JSON.parse(text) as T;
      } catch {
        payload = null;
      }
    }

    return {
      payload,
      status: response.status,
      ok: response.ok,
    };
  } finally {
    clearTimeout(timeout);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", handleAbort);
    }
  }
};

export const fetchJson = async <T>(
  url: string,
  init: RequestInit,
  options?: FetchJsonOptions,
): Promise<T> => {
  const normalizedOptions = {
    timeoutMs: options?.timeoutMs ?? 15000,
    retries: options?.retries ?? 0,
    retryDelayMs: options?.retryDelayMs ?? 350,
    signal: options?.signal,
  };

  let attempt = 0;
  let lastError: unknown = new Error("Request failed");

  while (attempt <= normalizedOptions.retries) {
    try {
      const result = await fetchJsonOnce<T>(url, init, normalizedOptions);
      if (result.ok) {
        return (result.payload ?? ({} as T)) as T;
      }

      const fallbackMessage = `Request failed with status ${result.status}`;
      const payloadError =
        result.payload &&
        typeof result.payload === "object" &&
        "error" in (result.payload as Record<string, unknown>) &&
        typeof (result.payload as Record<string, unknown>).error === "string"
          ? ((result.payload as Record<string, unknown>).error as string)
          : undefined;
      const message = payloadError ?? toErrorMessage(result.status, fallbackMessage);

      if (attempt < normalizedOptions.retries && isRetriableStatus(result.status)) {
        attempt += 1;
        await delay(normalizedOptions.retryDelayMs * attempt);
        continue;
      }

      throw new Error(message);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error("Request timed out. Please try again.");
      }

      lastError = error;
      if (attempt < normalizedOptions.retries) {
        attempt += 1;
        await delay(normalizedOptions.retryDelayMs * attempt);
        continue;
      }
      break;
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error("Request failed");
};
