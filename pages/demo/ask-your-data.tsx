import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { BarChart3, FileText, Lightbulb, RotateCcw, Sparkles } from "lucide-react";
import RGGrid, { type RGGridApi } from "@/components/RGGrid";
import InsightsPanel from "@/components/InsightsPanel";
import { ChartRenderer } from "@/charts/chartRenderer";
import type { ChartConfig } from "@/charts/chartGenerator";
import {
  createDefaultProviderManager,
  type AIProviderName,
} from "@/ai/providerManager";
import { generateDeterministicSuggestions } from "@/ai/suggestionsEngine";
import type { DatasetExplanation } from "@/insights/explainDataset";
import type { InsightReport } from "@/insights/insightEngine";
import type { GridEngineSnapshot } from "@/grid/coreEngine";
import type { GridCommand } from "@/grid/gridCommands";
import { buildDatasetSchema } from "@/grid/columnManager";
import { analyticsLiteColumns, createAnalyticsDataset } from "@/demo/analyticsDemoData";

type PromptScope = "auto" | "fresh" | "continue";
type ActionPanel = "charts" | "explain" | "insights";

const MODEL_OPTIONS: Array<{ value: AIProviderName; label: string }> = [
  { value: "openai", label: "OpenAI" },
  { value: "groq", label: "Groq" },
  { value: "gemini", label: "Gemini" },
  { value: "huggingface", label: "HuggingFace" },
];

const SCOPE_OPTIONS: Array<{ value: PromptScope; label: string; description: string }> = [
  {
    value: "auto",
    label: "Auto",
    description: "Auto-detect follow-ups like “only for Q3”.",
  },
  {
    value: "fresh",
    label: "Fresh",
    description: "Start from the full dataset.",
  },
  {
    value: "continue",
    label: "Continue",
    description: "Continue from the current result.",
  },
];

const formatCommandLabel = (command: GridCommand): string => {
  if (command.type === "filter") {
    return `${command.column} ${command.operator} ${String(command.value)}`;
  }
  if (command.type === "sort") {
    return `sort ${command.column} ${command.direction}`;
  }
  if (command.type === "search") {
    return `search "${command.query}"`;
  }
  if (command.type === "group") {
    return `group by ${command.column}`;
  }
  if (command.type === "aggregate") {
    return `${command.fn}(${command.column})`;
  }
  return `limit ${command.value}`;
};

const DatasetExplanationPanel = ({
  explanation,
  onRunQuery,
}: {
  explanation: DatasetExplanation | null;
  onRunQuery?: (prompt: string) => void;
}) => {
  if (!explanation) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm text-slate-600">No dataset explanation generated yet.</div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">Dataset explanation</h3>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-slate-100 px-2 py-0.5">
            Source: {explanation.source.toUpperCase()}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5">
            Rows: {explanation.summary.totalRows.toLocaleString()}
          </span>
          {(explanation.keyMetrics ?? []).map((metric) => {
            if (metric.stat === "rowCount") {
              return (
                <span
                  key={`metric-${metric.label}`}
                  className="rounded-full bg-slate-100 px-2 py-0.5"
                >
                  {metric.label}: {explanation.summary.totalRows.toLocaleString()}
                </span>
              );
            }

            const column = metric.column;
            if (!column) return null;
            const profile = explanation.summary.columns.find(
              (entry) => entry.column.toLowerCase() === column.toLowerCase(),
            );
            const stats = profile?.stats;
            if (!stats) return null;

            const value =
              metric.stat === "sum"
                ? stats.sum
                : metric.stat === "avg"
                  ? stats.avg
                  : metric.stat === "min"
                    ? stats.min
                    : stats.max;
            const formatted = Number.isFinite(value)
              ? Number.isInteger(value)
                ? value.toLocaleString()
                : value.toFixed(2)
              : "-";

            return (
              <span
                key={`metric-${metric.stat}-${column}`}
                className="rounded-full bg-slate-100 px-2 py-0.5"
                title={`${metric.stat}(${column})`}
              >
                {metric.label}: {formatted}
              </span>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Overview
          </div>
          <ul className="space-y-1 text-sm text-slate-700">
            {explanation.overview.map((line, index) => (
              <li key={`overview-${index}`}>{line}</li>
            ))}
          </ul>
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Key takeaways
          </div>
          <ul className="space-y-1 text-sm text-slate-700">
            {explanation.analysis.map((line, index) => (
              <li key={`analysis-${index}`} className="rounded-md bg-slate-50 px-3 py-2">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {explanation.highlights && explanation.highlights.length > 0 ? (
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Highlights
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {explanation.highlights.map((highlight) => {
              const breakdown = explanation.summary.candidateBreakdowns.find(
                (item) => item.id === highlight.breakdownId,
              );
              if (!breakdown) return null;

              const caption =
                breakdown.agg === "count"
                  ? `count by ${breakdown.dimension}`
                  : `${breakdown.agg}(${breakdown.metric ?? "value"}) by ${breakdown.dimension}`;
              const topN = highlight.topN ?? 6;

              return (
                <div
                  key={highlight.breakdownId}
                  className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                >
                  <div className="text-sm font-semibold text-slate-800">
                    {highlight.title}
                  </div>
                  <div className="text-xs text-slate-500">{caption}</div>

                  {highlight.note ? (
                    <div className="mt-2 text-sm text-slate-700">{highlight.note}</div>
                  ) : null}

                  <ul className="mt-3 space-y-1 text-sm text-slate-700">
                    {breakdown.rows.slice(0, topN).map((row) => (
                      <li
                        key={`${highlight.breakdownId}-${row.key}`}
                        className="flex items-center justify-between rounded bg-slate-50 px-2 py-1"
                      >
                        <span className="truncate">{row.key}</span>
                        <span className="tabular-nums">
                          {Number.isInteger(row.value)
                            ? row.value.toLocaleString()
                            : row.value.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {explanation.columns.length > 0 ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Column notes
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {explanation.columns.map((column) => (
              <div
                key={column.column}
                className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <div className="text-xs font-semibold text-slate-700">{column.column}</div>
                <div className="text-sm text-slate-700">{column.summary}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {explanation.recommendedQuestions && explanation.recommendedQuestions.length > 0 ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Suggested next questions
          </div>
          <div className="flex flex-wrap gap-2">
            {explanation.recommendedQuestions.map((promptValue) =>
              onRunQuery ? (
                <button
                  key={promptValue}
                  type="button"
                  onClick={() => onRunQuery(promptValue)}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                >
                  {promptValue}
                </button>
              ) : (
                <span
                  key={promptValue}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                >
                  {promptValue}
                </span>
              ),
            )}
          </div>
        </div>
      ) : null}

      {explanation.caveats && explanation.caveats.length > 0 ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-900/70">
            Caveats
          </div>
          <ul className="list-disc space-y-1 pl-5">
            {explanation.caveats.map((line, index) => (
              <li key={`caveat-${index}`}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};

export default function AskYourDataLightDemoPage() {
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => {
      if (wasDark) root.classList.add("dark");
    };
  }, []);

  const gridRef = useRef<RGGridApi | null>(null);

  const data = useMemo(() => createAnalyticsDataset(500), []);
  const providerManager = useMemo(() => createDefaultProviderManager(), []);
  const schema = useMemo(() => buildDatasetSchema(data, analyticsLiteColumns), [data]);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<AIProviderName>("openai");
  const [scope, setScope] = useState<PromptScope>("auto");
  const [queryRunning, setQueryRunning] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<GridEngineSnapshot | null>(null);
  const quickPrompts = useMemo(
    () => generateDeterministicSuggestions(data, schema, 6).slice(0, 5),
    [data, schema],
  );

  const [activePanel, setActivePanel] = useState<ActionPanel | null>(null);
  const [chart, setChart] = useState<ChartConfig | null>(null);
  const [insights, setInsights] = useState<InsightReport | null>(null);
  const [explanation, setExplanation] = useState<DatasetExplanation | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);

  const commandSignature = useMemo(
    () => JSON.stringify(snapshot?.commands ?? []),
    [snapshot?.commands],
  );

  useEffect(() => {
    setChart(null);
    setInsights(null);
    setExplanation(null);
    setActivePanel(null);
  }, [commandSignature]);

  const scopeDescription = useMemo(() => {
    return SCOPE_OPTIONS.find((item) => item.value === scope)?.description ?? "";
  }, [scope]);

  const appliedCommands = useMemo(() => {
    const commands = snapshot?.commands ?? [];
    if (commands.length === 0) return [];
    return commands.slice(-8).map((command) => ({
      key: JSON.stringify(command),
      label: formatCommandLabel(command),
    }));
  }, [snapshot?.commands]);

  const actionButtonClass = (panel: ActionPanel) =>
    clsx(
      "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition",
      activePanel === panel
        ? "border-slate-900 bg-slate-900 text-white"
        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    );

  const runQuery = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || !gridRef.current || queryRunning) return;

    setQueryRunning(true);
    setQueryError(null);

    try {
      gridRef.current.setAIProvider(model);
      await gridRef.current.runAIQuery(trimmed, model, scope);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "AI query failed.";
      setQueryError(message);
    } finally {
      setQueryRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
                Ask your data
              </h1>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">
                Light mode demo
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              This page drives the real `RGGrid` engine/plugins (AI query, grouping tree, charts,
              insights, dataset explanation).
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-sm text-blue-600">
            <Link href="/demo">All demos</Link>
            <Link href="/demo/ai-query">AI demo</Link>
            <Link href="/demo/nlq-query">Search demo</Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <form
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              await runQuery(prompt);
            }}
          >
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-slate-500" aria-hidden="true" />
                <div className="text-sm font-semibold text-slate-800">Ask your data</div>
              </div>

              <div className="flex flex-1 flex-col gap-2 md:flex-row md:items-center">
                <input
                  type="text"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder="Ask your data… e.g., Group by product and show sum(revenue)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-blue-500 focus:ring"
                />

                <select
                  value={model}
                  onChange={(event) => {
                    const next = event.target.value as AIProviderName;
                    setModel(next);
                    gridRef.current?.setAIProvider(next);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  aria-label="Model"
                >
                  {MODEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <select
                  value={scope}
                  onChange={(event) => setScope(event.target.value as PromptScope)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  aria-label="Scope"
                  title="Choose whether this prompt starts from the full dataset or continues current results"
                >
                  {SCOPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      Scope: {option.label}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={queryRunning || prompt.trim().length === 0}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {queryRunning ? "Running..." : "Submit"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gridRef.current?.clearCommands();
                    gridRef.current?.clearHistory();
                    setPrompt("");
                    setQueryError(null);
                    setActivePanel(null);
                    setChart(null);
                    setInsights(null);
                    setExplanation(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  title="Reset grid + outputs"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Reset
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="text-xs text-slate-500">{scopeDescription}</div>
              <div className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {(snapshot?.rows.length ?? data.length).toLocaleString()}
                </span>{" "}
                of{" "}
                <span className="font-medium text-slate-700">
                  {data.length.toLocaleString()}
                </span>{" "}
                rows
              </div>
            </div>
          </form>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Quick prompts
            </div>
            {quickPrompts.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {quickPrompts.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setPrompt(item);
                      void runQuery(item);
                    }}
                    className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700 transition hover:bg-blue-100"
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-sm text-slate-600">
                No quick prompts configured yet.
              </div>
            )}
          </div>

          {appliedCommands.length > 0 ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Applied commands
              </div>
              <div className="flex flex-wrap gap-2">
                {appliedCommands.map((chip) => (
                  <span
                    key={chip.key}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {queryError ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {queryError}
            </div>
          ) : null}
        </div>

        <RGGrid
          ref={gridRef}
          data={data}
          columns={analyticsLiteColumns}
          title="Ask Your Data"
          defaultQueryMode="ai"
          defaultProvider="openai"
          defaultPromptScope="auto"
          defaultPageSize={25}
          ai={{ providerManager, allowNLQFallback: false }}
          showHeader={false}
          showQueryInput={false}
          showCharts={false}
          showInsights={false}
          showDatasetExplanation={false}
          includeDynamicColumns={false}
          useGroupedFocusColumns={false}
          onSnapshotChange={setSnapshot}
        />

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={actionButtonClass("charts")}
              onClick={() => {
                const config = gridRef.current?.generateChart("bar") ?? null;
                setChart(config);
                setInsights(null);
                setExplanation(null);
                setActivePanel("charts");
              }}
              disabled={queryRunning || (snapshot?.summary.filteredRows ?? data.length) === 0}
            >
              <BarChart3 size={16} aria-hidden="true" />
              Generate charts
            </button>

            <button
              type="button"
              className={actionButtonClass("explain")}
              onClick={async () => {
                if (!gridRef.current) return;
                setExplainLoading(true);
                try {
                  gridRef.current.setAIProvider(model);
                  const next = await gridRef.current.explainDataset();
                  setExplanation(next);
                  setChart(null);
                  setInsights(null);
                  setActivePanel("explain");
                } finally {
                  setExplainLoading(false);
                }
              }}
              disabled={queryRunning || explainLoading || (snapshot?.summary.filteredRows ?? data.length) === 0}
            >
              <FileText size={16} aria-hidden="true" />
              {explainLoading ? "Explaining..." : "Explain dataset"}
            </button>

            <button
              type="button"
              className={actionButtonClass("insights")}
              onClick={async () => {
                if (!gridRef.current) return;
                setInsightsLoading(true);
                try {
                  gridRef.current.setAIProvider(model);
                  const report = await gridRef.current.runInsights();
                  setInsights(report);
                  setChart(null);
                  setExplanation(null);
                  setActivePanel("insights");
                } finally {
                  setInsightsLoading(false);
                }
              }}
              disabled={
                queryRunning ||
                insightsLoading ||
                (snapshot?.summary.filteredRows ?? data.length) === 0
              }
            >
              <Lightbulb size={16} aria-hidden="true" />
              {insightsLoading ? "Generating..." : "Insights"}
            </button>
          </div>

          {activePanel === null ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
              Choose an action to explore the current dataset view.
            </div>
          ) : null}

          {activePanel === "charts" ? <ChartRenderer config={chart} /> : null}
          {activePanel === "insights" ? (
            <InsightsPanel
              report={insights}
              title="Insights (current view)"
              onRunQuery={(promptValue) => {
                setPrompt(promptValue);
                void runQuery(promptValue);
              }}
            />
          ) : null}
          {activePanel === "explain" ? (
            <DatasetExplanationPanel
              explanation={explanation}
              onRunQuery={(promptValue) => {
                setPrompt(promptValue);
                void runQuery(promptValue);
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
