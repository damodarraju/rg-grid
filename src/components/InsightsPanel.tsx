import React, { useState } from "react";
import type { DataInsight } from "../ai/types";
import { useAIGridStore } from "../store/aiGridStore";

const SEVERITY_STYLES: Record<DataInsight["severity"], string> = {
  info: "border-sky-200 bg-sky-50",
  warn: "border-amber-200 bg-amber-50",
  critical: "border-rose-200 bg-rose-50",
};

const SEVERITY_TITLE_STYLES: Record<DataInsight["severity"], string> = {
  info: "text-sky-900",
  warn: "text-amber-900",
  critical: "text-rose-900",
};

const TYPE_LABELS: Record<DataInsight["type"], string> = {
  trend: "Trend",
  anomaly: "Anomaly",
  distribution: "Distribution",
  comparison: "Comparison",
  recommendation: "Action",
};

function InsightCard({ insight }: { insight: DataInsight }) {
  return (
    <div className={`rounded-sm border p-3 ${SEVERITY_STYLES[insight.severity]}`}>
      <div className="flex items-start gap-2">
        <span className="shrink-0 rounded-sm border border-white bg-white px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
          {TYPE_LABELS[insight.type]}
        </span>
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${SEVERITY_TITLE_STYLES[insight.severity]}`}>
            {insight.title}
            {insight.affectedCount !== undefined && (
              <span className="ml-2 text-xs font-medium opacity-70">
                ({insight.affectedCount} rows)
              </span>
            )}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            {insight.detail}
          </p>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-sm border border-slate-200 bg-white p-3">
      <div className="mb-2 h-3 w-1/4 rounded-sm bg-slate-200" />
      <div className="mb-1 h-4 w-3/4 rounded-sm bg-slate-200" />
      <div className="h-3 w-full rounded-sm bg-slate-200" />
    </div>
  );
}

export function InsightsPanel() {
  const insights = useAIGridStore((state) => state.insights);
  const loading = useAIGridStore((state) => state.insightsLoading);
  const setInsights = useAIGridStore((state) => state.setInsights);
  const [collapsed, setCollapsed] = useState(false);

  if (!loading && !insights) return null;

  return (
    <div className="mb-2 overflow-hidden rounded-sm border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">
            AI Insights
          </span>
          {loading && (
            <span className="animate-pulse text-xs font-medium text-slate-500">Analysing...</span>
          )}
          {insights && !loading && (
            <span className="rounded-sm bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {insights.insights.length} findings
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="rounded-sm px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            {collapsed ? "Show" : "Collapse"}
          </button>
          <button
            type="button"
            onClick={() => setInsights(null)}
            className="rounded-sm px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            Dismiss
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="max-h-[26rem] overflow-y-auto p-4">
          {loading ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          ) : insights ? (
            <>
              <p className="mb-3 text-sm leading-relaxed text-slate-700">
                {insights.summary}
              </p>
              <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {insights.insights.map((insight, index) => (
                  <InsightCard key={`${insight.title}-${index}`} insight={insight} />
                ))}
              </div>
              {insights.dataQualityNotes.length > 0 && (
                <div className="mt-2 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Data quality
                  </p>
                  <ul className="list-inside list-disc space-y-0.5 text-xs text-slate-600">
                    {insights.dataQualityNotes.map((note, index) => (
                      <li key={`${note}-${index}`}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
