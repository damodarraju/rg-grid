import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdvancedTable, {
  type Column,
  type RemoteDataSource,
} from "@/components/advancedTable";
import type { AISearchExecutor, AISearchResult } from "@/features/ai/types";
import { fetchJson } from "@/utils/http";

type Account = {
  id: number;
  company: string;
  domain: string;
  owner: string;
  plan: "Starter" | "Pro" | "Enterprise";
  seats: number;
  mrr: number;
  renewal: string;
  status: "Healthy" | "At Risk" | "Churned";
  region: "NA" | "EMEA" | "APAC";
};

const BACKEND_BASE_URL =
  process.env.NEXT_PUBLIC_RGGRID_BACKEND_URL ?? "http://localhost:8080";
const BACKEND_REQUEST_TIMEOUT_MS = 15000;

const STATUS_STYLES: Record<Account["status"], string> = {
  Healthy: "bg-green-100 text-green-700 border border-green-200",
  "At Risk": "bg-amber-100 text-amber-700 border border-amber-200",
  Churned: "bg-red-100 text-red-700 border border-red-200",
};

const columns: Column<Account>[] = [
  { key: "id", label: "ID", sortable: true, showFilter: true, width: 90 },
  { key: "company", label: "Company", sortable: true, showFilter: true, width: 220 },
  { key: "domain", label: "Domain", sortable: true, showFilter: true, width: 220 },
  { key: "owner", label: "Owner", sortable: true, showFilter: true, width: 180 },
  { key: "plan", label: "Plan", sortable: true, showFilter: true, width: 120 },
  {
    key: "seats",
    label: "Seats",
    sortable: true,
    showFilter: true,
    width: 120,
    align: "right",
  },
  {
    key: "mrr",
    label: "MRR",
    sortable: true,
    showFilter: true,
    width: 140,
    align: "right",
    render: (value) =>
      typeof value === "number"
        ? value.toLocaleString("en-US", {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0,
          })
        : String(value ?? ""),
  },
  {
    key: "renewal",
    label: "Renewal",
    sortable: true,
    showFilter: true,
    width: 160,
    render: (value) => {
      if (typeof value !== "string") return String(value ?? "");
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return value;
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });
    },
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    showFilter: true,
    width: 140,
    render: (value) => {
      const status = String(value ?? "") as Account["status"];
      const style = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700";
      return (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>
          {status}
        </span>
      );
    },
  },
  { key: "region", label: "Region", sortable: true, showFilter: true, width: 120 },
];

const backendAiExecutor: AISearchExecutor<Account> = async ({
  query,
  model,
  metadata,
}) => {
  return fetchJson<AISearchResult>(
    `${BACKEND_BASE_URL}/api/v1/ai/search`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        model,
        metadata,
      }),
    },
    {
      timeoutMs: BACKEND_REQUEST_TIMEOUT_MS,
      retries: 1,
    },
  );
};

export default function BackendDemoPage() {
  const [backendHealth, setBackendHealth] = useState<
    { ok: boolean; datasetRows?: number; service?: string } | null
  >(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchJson<{
      ok: boolean;
      datasetRows?: number;
      service?: string;
    }>(
      `${BACKEND_BASE_URL}/health`,
      { method: "GET" },
      { timeoutMs: 8000, retries: 0 },
    )
      .then((payload) => {
        if (cancelled) return;
        setBackendHealth(payload);
        setHealthError(null);
      })
      .catch((error) => {
        if (cancelled) return;
        setBackendHealth(null);
        setHealthError(
          error instanceof Error ? error.message : "Unable to reach backend service",
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const remoteDataSource = useMemo<RemoteDataSource<Account>>(
    () => ({
      fetchRows: async (request, context) => {
        const payload = await fetchJson<{
          rows?: Account[];
          totalRows?: number;
          metadata?: Record<string, unknown>;
        }>(
          `${BACKEND_BASE_URL}/api/v1/query`,
          {
            method: "POST",
            signal: context.signal,
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(request),
          },
          {
            timeoutMs: BACKEND_REQUEST_TIMEOUT_MS,
            retries: 1,
            signal: context.signal,
          },
        );

        return {
          rows: Array.isArray(payload.rows) ? payload.rows : [],
          totalRows:
            typeof payload.totalRows === "number" && Number.isFinite(payload.totalRows)
              ? payload.totalRows
              : 0,
          metadata: payload.metadata,
        };
      },
    }),
    [],
  );

  return (
    <main className="min-h-screen bg-white-150 dark:bg-slate-950 p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-dark-300 dark:text-slate-100">
            Backend Integration Demo
          </h1>
          <p className="text-sm text-grey-300 dark:text-slate-400 mt-1">
            Uses standalone backend service at <code>{BACKEND_BASE_URL}</code>
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center rounded-lg border border-grey-100 px-3 py-2 text-xs text-grey-300 transition-colors hover:text-dark-200 hover:border-grey-200"
        >
          Back to Main Demo
        </Link>
      </div>

      <div className="mb-4 rounded-xl border border-grey-100 bg-white px-4 py-3 text-xs text-grey-300">
        {backendHealth?.ok ? (
          <span>
            Backend healthy: <strong>{backendHealth.service ?? "service"}</strong> ·
            dataset rows: <strong>{backendHealth.datasetRows?.toLocaleString() ?? "n/a"}</strong>
          </span>
        ) : (
          <span className="text-red-600">
            Backend unavailable. {healthError ?? "Start backend-api first."}
          </span>
        )}
      </div>

      <AdvancedTable<Account>
        data={[]}
        remoteDataSource={remoteDataSource}
        columns={columns}
        defaultPageSize={25}
        pagination
        sortable
        resizable
        rowReorderable={false}
        search={{
          defaultMode: "standard",
          standardPlaceholder: "Search across 100k+ backend rows...",
          ai: {
            enabled: true,
            requestMode: "plan-only",
            maxContextRows: 60,
            defaultModel: "backend/deterministic",
            models: [
              { id: "backend/deterministic", label: "Backend · Deterministic AI" },
              { id: "openai/gpt-5-mini", label: "OpenAI · GPT-5 mini" },
              { id: "groq/llama-3.3-70b-versatile", label: "Groq · Llama 3.3 70B" },
            ],
            executor: backendAiExecutor,
            placeholder:
              "Try: group by country then plan and show MRR / seats, or top companies by MRR",
            placeholderPrompts: [
              "Group by country then plan and show MRR and seats",
              "Top companies by MRR",
              "Show At Risk accounts by region",
            ],
            runButtonLabel: "Run Backend AI",
            applyRowFilter: false,
          },
        }}
      />
    </main>
  );
}
