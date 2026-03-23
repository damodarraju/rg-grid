import type { AIProvider } from "./providers";
import type { DataSample } from "./dataSampler";
import type {
  AIGridError,
  GridIntent,
  InsightsResponse,
  RuleSuggestionsResponse,
} from "./types";

interface BaseRequestParams {
  provider?: AIProvider;
  model?: string;
}

export interface AIClientEndpoints {
  gridCommandPath?: string;
  gridInsightsPath?: string;
  gridRuleSuggestionsPath?: string;
  providersPath?: string;
}

export interface AvailableProvider {
  id: AIProvider;
  label: string;
  models: string[];
  defaultModel: string;
}

export interface AvailableProvidersResponse {
  providers: AvailableProvider[];
  defaultProvider: AIProvider;
}

async function post<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (data && typeof data === "object" && "code" in data) {
      throw data as AIGridError;
    }
    throw {
      code: "UNKNOWN",
      message: `Request failed: ${response.status}`,
      retryable: response.status >= 500,
    } satisfies AIGridError;
  }

  return data as T;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(path, { method: "GET" });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (data && typeof data === "object" && "code" in data) {
      throw data as AIGridError;
    }
    throw {
      code: "UNKNOWN",
      message: `Request failed: ${response.status}`,
      retryable: response.status >= 500,
    } satisfies AIGridError;
  }

  return data as T;
}

export async function fetchGridIntent(
  prompt: string,
  columnNames: string[],
  params: BaseRequestParams = {},
  endpoint = "/api/ai/grid-command",
): Promise<GridIntent> {
  return post<GridIntent>(endpoint, {
    prompt,
    columnNames,
    provider: params.provider,
    model: params.model,
  });
}

export async function fetchGridInsights(
  columnNames: string[],
  dataSample: DataSample,
  params: BaseRequestParams = {},
  endpoint = "/api/ai/grid-insights",
): Promise<InsightsResponse> {
  return post<InsightsResponse>(endpoint, {
    columnNames,
    dataSample,
    provider: params.provider,
    model: params.model,
  });
}

export async function fetchRuleSuggestions(
  columnNames: string[],
  dataSample: DataSample,
  params: BaseRequestParams = {},
  endpoint = "/api/ai/grid-rule-suggestions",
): Promise<RuleSuggestionsResponse> {
  return post<RuleSuggestionsResponse>(endpoint, {
    columnNames,
    dataSample,
    provider: params.provider,
    model: params.model,
  });
}

export async function fetchAvailableProviders(
  endpoint = "/api/ai/providers",
): Promise<AvailableProvidersResponse> {
  return get<AvailableProvidersResponse>(endpoint);
}
