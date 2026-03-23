import type { AIErrorCode, AIGridError } from "./types";

export const stripMarkdownFences = (raw: string): string =>
  raw.replace(/^```(?:json)?\n?/i, "").replace(/\n?```$/, "").trim();

export async function callClaude(
  system: string,
  user: string,
  model: string,
  apiKey: string,
  endpoint = "https://api.anthropic.com/v1/messages",
): Promise<string> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      temperature: 0,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throwProviderError(response.status, data?.error?.message);
  }

  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  return data?.content?.find((block) => block.type === "text")?.text ?? "";
}

export async function callOpenAICompat(
  endpoint: string,
  system: string,
  user: string,
  model: string,
  apiKey: string,
): Promise<string> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throwProviderError(response.status, data?.error?.message);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data?.choices?.[0]?.message?.content ?? "";
}

function throwProviderError(status: number, providerMessage?: string): never {
  const map: Record<number, AIErrorCode> = {
    401: "MISSING_API_KEY",
    402: "QUOTA_EXCEEDED",
    429: "RATE_LIMITED",
  };
  const code: AIErrorCode =
    map[status] ?? (status >= 500 ? "PROVIDER_UNAVAILABLE" : "UNKNOWN");

  const messages: Record<AIErrorCode, string> = {
    MISSING_API_KEY:
      "Invalid or missing API key. Check your environment variables.",
    PROVIDER_UNAVAILABLE:
      "The AI provider is temporarily unavailable. Try again in a moment.",
    RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
    QUOTA_EXCEEDED: "API quota exceeded. Check your billing limits.",
    PARSE_FAILED: "The AI returned an unreadable response.",
    LOW_CONFIDENCE: "The AI wasn't confident enough to apply this command.",
    NO_COLUMNS: "No column names were provided.",
    INVALID_COLUMN: "The AI referenced a column that doesn't exist.",
    NETWORK_ERROR: "Network error. Check your connection.",
    UNKNOWN: "An unexpected error occurred.",
  };

  const error: AIGridError = {
    code,
    message: messages[code],
    retryable: ["RATE_LIMITED", "PROVIDER_UNAVAILABLE", "NETWORK_ERROR", "UNKNOWN"].includes(
      code,
    ),
    providerMessage,
  };
  throw error;
}

export function mapProviderError(error: unknown): AIGridError {
  if (error && typeof error === "object" && "code" in error) {
    return error as AIGridError;
  }

  if (error instanceof TypeError) {
    return {
      code: "NETWORK_ERROR",
      message: "Network error. Check your connection.",
      retryable: true,
    };
  }

  return {
    code: "UNKNOWN",
    message: "An unexpected error occurred.",
    retryable: true,
  };
}
