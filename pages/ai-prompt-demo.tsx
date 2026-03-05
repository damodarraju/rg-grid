import { useEffect, useMemo, useState } from "react";
import type { Column } from "@/components/advancedTable";
import AdvancedTable from "@/components/advancedTable";
import { aiPromptPlugin } from "@/plugins/aiPromptPlugin";
import type { AIProviderRequest, AIResponse } from "@/types/ai";
import { type SupportedAIProvider } from "@/plugins/aiProvider";

type Customer = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  orders: number;
};

const customerColumns: Column<Customer>[] = [
  { key: "customer", label: "Customer", sortable: true, showFilter: true },
  { key: "country", label: "Country", sortable: true, showFilter: true },
  { key: "revenue", label: "Revenue", sortable: true, align: "right" },
  { key: "orders", label: "Orders", sortable: true, align: "right" },
];

const customerData: Customer[] = [
  { id: 1, customer: "Northwind", country: "Germany", revenue: 24000, orders: 31 },
  { id: 2, customer: "Nimbus", country: "USA", revenue: 11800, orders: 14 },
  { id: 3, customer: "Acme", country: "Germany", revenue: 8600, orders: 9 },
  { id: 4, customer: "Vertex", country: "France", revenue: 15400, orders: 22 },
  { id: 5, customer: "Globex", country: "USA", revenue: 29800, orders: 41 },
  { id: 6, customer: "Initech", country: "India", revenue: 13200, orders: 16 },
  { id: 7, customer: "Skylab", country: "Germany", revenue: 17700, orders: 24 },
  { id: 8, customer: "Pinecone", country: "UK", revenue: 9900, orders: 11 },
];

const PROVIDER_OPTIONS: Array<{
  value: SupportedAIProvider;
  label: string;
  keyName: string;
}> = [
  { value: "openai", label: "OpenAI", keyName: "NEXT_PUBLIC_OPENAI_API_KEY" },
  { value: "groq", label: "Groq", keyName: "NEXT_PUBLIC_GROQ_API_KEY" },
  { value: "gemini", label: "Gemini", keyName: "NEXT_PUBLIC_GEMINI_API_KEY" },
  {
    value: "huggingface",
    label: "Hugging Face",
    keyName: "NEXT_PUBLIC_HUGGINGFACE_API_KEY",
  },
];

type ProviderKeyStatus = Record<SupportedAIProvider, boolean>;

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

const toProvider = (value: string | undefined): SupportedAIProvider => {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "openai") return "openai";
  if (normalized === "groq") return "groq";
  if (normalized === "gemini") return "gemini";
  if (normalized === "huggingface") return "huggingface";
  return "openai";
};

const defaultProvider = toProvider(process.env.NEXT_PUBLIC_AI_PROVIDER);
const hasClientProviderEnv = Boolean(process.env.NEXT_PUBLIC_AI_PROVIDER);
const clientProviderLabel = process.env.NEXT_PUBLIC_AI_PROVIDER ?? "(unset)";

const CLIENT_KEY_STATUS: ProviderKeyStatus = {
  openai: Boolean(process.env.NEXT_PUBLIC_OPENAI_API_KEY),
  groq: Boolean(process.env.NEXT_PUBLIC_GROQ_API_KEY),
  gemini: Boolean(process.env.NEXT_PUBLIC_GEMINI_API_KEY),
  huggingface: Boolean(process.env.NEXT_PUBLIC_HUGGINGFACE_API_KEY),
};

const stringifyPayload = (payload: string | AIResponse): string => {
  if (typeof payload === "string") {
    return payload;
  }
  try {
    return JSON.stringify(payload, null, 2);
  } catch {
    return String(payload);
  }
};

export default function AIPromptDemoPage() {
  const [activeProvider, setActiveProvider] =
    useState<SupportedAIProvider>(defaultProvider);
  const [serverEnvStatus, setServerEnvStatus] =
    useState<ServerEnvStatusResponse | null>(null);
  const [serverEnvError, setServerEnvError] = useState<string | null>(null);
  const [lastRawResponse, setLastRawResponse] = useState<string | null>(null);
  const [lastActions, setLastActions] = useState<AIResponse | null>(null);
  const [lastPromptError, setLastPromptError] = useState<string | null>(null);
  const [requestCount, setRequestCount] = useState(0);
  const selectedOption =
    PROVIDER_OPTIONS.find((option) => option.value === activeProvider) ??
    PROVIDER_OPTIONS[0];
  const hasApiKey = serverEnvStatus?.keys.server[activeProvider] ?? false;
  const aiProvider = useMemo(
    () =>
      ({
        name: `server:${activeProvider}`,
        complete: async (request: AIProviderRequest): Promise<string | AIResponse> => {
          const response = await fetch("/api/ai-complete", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              provider: activeProvider,
              request,
            }),
          });

          const payload = (await response.json()) as {
            content?: string | AIResponse;
            error?: string;
          };

          if (!response.ok) {
            throw new Error(payload.error || "AI completion request failed.");
          }

          if (!payload || payload.content === undefined) {
            throw new Error("AI completion response was empty.");
          }

          return payload.content;
        },
      }),
    [activeProvider],
  );
  const aiPrompt = useMemo(
    () =>
      aiPromptPlugin({
        provider: aiProvider,
        onRawResponse: (payload) => {
          setRequestCount((count) => count + 1);
          setLastRawResponse(stringifyPayload(payload));
          setLastPromptError(null);
        },
        onActionsApplied: (response) => {
          setLastActions(response);
          setLastPromptError(null);
        },
        onError: (error) => {
          setLastPromptError(error.message);
        },
      }),
    [aiProvider],
  );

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

        if (!hasClientProviderEnv && status.provider.aiProvider) {
          setActiveProvider(toProvider(status.provider.aiProvider));
        }
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        const message =
          error instanceof Error
            ? error.message
            : "Unable to load server env status.";
        setServerEnvError(message);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setLastRawResponse(null);
    setLastActions(null);
    setLastPromptError(null);
    setRequestCount(0);
  }, [activeProvider]);

  return (
    <div className="min-h-screen bg-white-100 py-8">
      <main className="max-w-6xl mx-auto px-4 sm:px-6">
        <h1 className="text-xl sm:text-2xl font-semibold text-dark-300">
          RGGrid AI Prompt Demo
        </h1>
        <p className="mt-2 text-sm text-grey-300">
          Try prompts like: "Show top customers by revenue", "Customers from Germany
          with revenue &gt; 10000", "Sort by revenue descending", "Group revenue by
          country", or "Group by country then customer".
        </p>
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
            onChange={(event) =>
              setActiveProvider(toProvider(event.target.value))
            }
            className="h-9 rounded-lg border border-grey-100 bg-white px-3 text-xs sm:text-sm text-dark-300 focus:outline-none focus:border-primary-400"
          >
            {PROVIDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-2 text-xs text-grey-300">
          Active provider: <span className="font-semibold">{selectedOption.label}</span>
        </p>
        <div className="mt-3 rounded-xl border border-grey-100 bg-white p-3">
          <p className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
            Env Diagnostics
          </p>
          <p className="mt-2 text-xs text-grey-300">
            Client NEXT_PUBLIC_AI_PROVIDER:{" "}
            <span className="font-semibold text-dark-300">{clientProviderLabel}</span>
          </p>
          <p className="mt-1 text-xs text-grey-300">
            Server AI_PROVIDER:{" "}
            <span className="font-semibold text-dark-300">
              {serverEnvStatus?.provider.aiProvider ?? "(loading...)"}
            </span>
          </p>
          {serverEnvError ? (
            <p className="mt-1 text-xs text-red-200">{serverEnvError}</p>
          ) : null}
          <div className="mt-2 space-y-1">
            {PROVIDER_OPTIONS.map((option) => (
              <p key={option.value} className="text-xs text-grey-300">
                {option.label}: client key{" "}
                <span className="font-semibold text-dark-300">
                  {CLIENT_KEY_STATUS[option.value] ? "present" : "missing"}
                </span>
                , server key{" "}
                <span className="font-semibold text-dark-300">
                  {serverEnvStatus
                    ? serverEnvStatus.keys.server[option.value]
                      ? "present"
                      : "missing"
                    : "(loading...)"}
                </span>
              </p>
            ))}
          </div>
        </div>
        {!hasApiKey ? (
          <p className="mt-2 text-xs text-red-200">
            Missing server key for {selectedOption.label}. Set{" "}
            <code>{selectedOption.keyName.replace("NEXT_PUBLIC_", "")}</code> (or{" "}
            <code>{selectedOption.keyName}</code>) in your env and restart dev server.
          </p>
        ) : null}
        <div className="mt-3 rounded-xl border border-grey-100 bg-white p-3">
          <p className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
            AI Response Debug
          </p>
          <p className="mt-2 text-xs text-grey-300">
            Requests sent this session:{" "}
            <span className="font-semibold text-dark-300">{requestCount}</span>
          </p>
          {lastPromptError ? (
            <p className="mt-1 text-xs text-red-200">
              Last prompt error: {lastPromptError}
            </p>
          ) : null}
          <div className="mt-2 grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
                Raw provider payload
              </p>
              <pre className="mt-1 max-h-56 overflow-auto rounded-lg bg-white-200 p-2 text-[11px] leading-5 text-dark-300 whitespace-pre-wrap break-words">
                {lastRawResponse ?? "No response yet. Submit a prompt to inspect payload."}
              </pre>
            </div>
            <div>
              <p className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
                Parsed actions applied
              </p>
              <pre className="mt-1 max-h-56 overflow-auto rounded-lg bg-white-200 p-2 text-[11px] leading-5 text-dark-300 whitespace-pre-wrap break-words">
                {lastActions
                  ? JSON.stringify(lastActions, null, 2)
                  : "No validated actions applied yet."}
              </pre>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <AdvancedTable
            data={customerData}
            columns={customerColumns}
            defaultPageSize={10}
            sortable
            pagination
            rowReorderable
            showRowDragHandle
            getRowId={(row) => row.id}
            plugins={[aiPrompt]}
          />
        </div>
      </main>
    </div>
  );
}
