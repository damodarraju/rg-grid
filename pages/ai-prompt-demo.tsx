import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdvancedTable from "@/components/advancedTable";
import { legacyPromptFeature } from "@/plugins/legacyPromptFeature";
import {
  createCustomerDataset,
  customerColumns,
  type CustomerRow,
} from "@/demo/aiPromptDemoData";
import { validatePromptResult } from "@/parser/promptParser";
import type { AIProvider, GridSchema, PromptResult } from "@/types/nlq";
import type { SupportedAIProvider } from "@/plugins/aiProvider";

type ProviderKeyStatus = Record<SupportedAIProvider, boolean>;
type PromptEngineMode = "nlq" | "ai";

type ServerEnvStatusResponse = {
  provider: {
    aiProvider: string | null;
    nextPublicAiProvider: string | null;
  };
  keys: {
    server: ProviderKeyStatus;
    client: ProviderKeyStatus;
  };
};

type AICompleteResponse = {
  content?: unknown;
  error?: string;
};

const PROVIDER_OPTIONS: Array<{
  value: SupportedAIProvider;
  label: string;
}> = [
  { value: "openai", label: "OpenAI" },
  { value: "groq", label: "Groq" },
  { value: "gemini", label: "Gemini" },
  { value: "huggingface", label: "Hugging Face" },
];

const toProvider = (value: string | null | undefined): SupportedAIProvider => {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "groq") return "groq";
  if (normalized === "gemini") return "gemini";
  if (normalized === "huggingface") return "huggingface";
  return "openai";
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const unwrapJsonPayload = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed.startsWith("```")) return trimmed;

  const firstBreak = trimmed.indexOf("\n");
  const fenceBody = firstBreak === -1 ? "" : trimmed.slice(firstBreak + 1);
  const lastFence = fenceBody.lastIndexOf("```");
  return (lastFence >= 0 ? fenceBody.slice(0, lastFence) : fenceBody).trim();
};

const parseJsonValue = (value: string): unknown => {
  const directPayload = unwrapJsonPayload(value);

  try {
    return JSON.parse(directPayload);
  } catch {
    const start = directPayload.indexOf("{");
    const end = directPayload.lastIndexOf("}");
    if (start === -1 || end <= start) {
      throw new Error("AI response did not include valid JSON.");
    }
    return JSON.parse(directPayload.slice(start, end + 1));
  }
};

const normalizeProviderPayload = (payload: unknown): unknown => {
  const parsed = typeof payload === "string" ? parseJsonValue(payload) : payload;

  if (Array.isArray(parsed)) {
    return { actions: parsed };
  }
  if (!isRecord(parsed)) {
    return parsed;
  }

  if (Array.isArray(parsed.actions)) return parsed;
  if (Array.isArray(parsed.operations)) {
    return { ...parsed, actions: parsed.operations };
  }
  if (Array.isArray(parsed.steps)) {
    return { ...parsed, actions: parsed.steps };
  }
  if (isRecord(parsed.action)) {
    return { ...parsed, actions: [parsed.action] };
  }

  return parsed;
};

const buildAIPromptSystemMessage = (schema: GridSchema): string => {
  const columns = JSON.stringify(schema.columns, null, 2);

  return `You are a data grid assistant.

Convert user requests into JSON actions.

Only return valid JSON.
Do not include markdown.
Do not include explanations.

Available columns:
${columns}

Allowed operations:
filter
sort
group
limit
aggregate

Allowed filter operators:
equals
>
<
>=
<=
contains

Allowed aggregate functions:
sum
avg
min
max

Return format:
{
  "actions": [],
  "feedback": []
}

For grouping, use one action:
{ "type": "group", "columns": ["country", "customer"] }

Example:
User: Show top customers by revenue
Response:
{
  "actions": [
    { "type": "sort", "column": "revenue", "direction": "desc" },
    { "type": "limit", "count": 10 }
  ],
  "feedback": [
    "Sorted by revenue (desc)",
    "Showing top 10 rows"
  ]
}`;
};

export default function AIPromptDemoPage() {
  const customers = useMemo(() => createCustomerDataset(600), []);
  const [engineMode, setEngineMode] = useState<PromptEngineMode>("nlq");
  const [activeProvider, setActiveProvider] =
    useState<SupportedAIProvider>("openai");
  const [serverEnvStatus, setServerEnvStatus] =
    useState<ServerEnvStatusResponse | null>(null);
  const [serverEnvError, setServerEnvError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    fetch("/api/ai-env-status")
      .then(async (response) => {
        if (!response.ok) {
          const payload = await response.text();
          throw new Error(payload || "Unable to load env status.");
        }
        return (await response.json()) as ServerEnvStatusResponse;
      })
      .then((status) => {
        if (!mounted) return;
        setServerEnvStatus(status);
        setServerEnvError(null);
        if (status.provider.aiProvider) {
          setActiveProvider(toProvider(status.provider.aiProvider));
        }
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setServerEnvError(
          error instanceof Error
            ? error.message
            : "Unable to load server env status.",
        );
      });

    return () => {
      mounted = false;
    };
  }, []);

  const aiProvider = useMemo<AIProvider>(
    () => ({
      interpret: async (prompt: string, schema: GridSchema): Promise<PromptResult> => {
        const response = await fetch("/api/ai-complete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            provider: activeProvider,
            request: {
              systemPrompt: buildAIPromptSystemMessage(schema),
              userPrompt: prompt,
              schema,
            },
          }),
        });

        const payload = (await response.json()) as AICompleteResponse;
        if (!response.ok) {
          throw new Error(payload.error || "AI completion request failed.");
        }
        if (payload.content === undefined) {
          throw new Error("AI completion response was empty.");
        }

        return validatePromptResult(normalizeProviderPayload(payload.content), schema);
      },
    }),
    [activeProvider],
  );

  const legacyQueryFeature = useMemo(
    () =>
      legacyPromptFeature<CustomerRow>({
        provider: engineMode === "ai" ? aiProvider : undefined,
      }),
    [aiProvider, engineMode],
  );

  const hasServerKey = serverEnvStatus?.keys.server[activeProvider] ?? false;

  return (
    <div className="min-h-screen bg-white-100 py-8">
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-semibold text-dark-300">
            RGGrid Prompt Demo
          </h1>
          <Link href="/" className="text-xs sm:text-sm text-primary-500">
            Back to home
          </Link>
        </div>

        <p className="mt-2 text-sm text-grey-300">
          Single-table demo with one query bar. Switch engines below to run local
          NLQ only, or local NLQ + AI fallback.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
            Prompt engine
          </span>
          <div className="inline-flex rounded-lg border border-grey-100 bg-white p-0.5">
            <button
              type="button"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                engineMode === "nlq"
                  ? "bg-primary-100 text-primary-600"
                  : "text-grey-300 hover:text-dark-300"
              }`}
              onClick={() => setEngineMode("nlq")}
            >
              Local NLQ
            </button>
            <button
              type="button"
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                engineMode === "ai"
                  ? "bg-primary-100 text-primary-600"
                  : "text-grey-300 hover:text-dark-300"
              }`}
              onClick={() => setEngineMode("ai")}
            >
              AI fallback
            </button>
          </div>
        </div>

        {engineMode === "ai" ? (
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
            <label
              htmlFor="ai-provider-select"
              className="text-xs font-semibold text-grey-300 uppercase tracking-wider"
            >
              AI Provider
            </label>
            <select
              id="ai-provider-select"
              value={activeProvider}
              onChange={(event) => setActiveProvider(toProvider(event.target.value))}
              className="h-9 rounded-lg border border-grey-100 bg-white px-3 text-xs sm:text-sm text-dark-300 focus:outline-none focus:border-primary-400"
            >
              {PROVIDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="text-xs text-grey-300">
              Server key:{" "}
              <span className="font-semibold text-dark-300">
                {hasServerKey ? "present" : "missing"}
              </span>
            </span>
          </div>
        ) : (
          <p className="mt-3 text-xs text-grey-300">
            Local mode runs only the built-in regex parser (no AI API calls).
          </p>
        )}

        {serverEnvError && engineMode === "ai" ? (
          <p className="mt-2 text-xs text-red-200">{serverEnvError}</p>
        ) : null}

        <p className="mt-3 text-xs text-grey-300">
          Try: Show top customers by revenue, Customers from Germany,
          Revenue &gt; 10000, Group by country then customer, Total revenue by
          country.
        </p>

        <div className="mt-6">
          <AdvancedTable
            key={`ai-prompt-demo-${engineMode}-${activeProvider}`}
            data={customers}
            columns={customerColumns}
            plugins={[legacyQueryFeature]}
            defaultPageSize={25}
            pagination
            sortable
            showSearchInput={false}
          />
        </div>
      </main>
    </div>
  );
}
