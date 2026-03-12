import React from "react";
import type { InsightReport } from "../insights/insightEngine";

export type InsightsPanelProps = {
  report: InsightReport | null;
  title?: string;
  onRunQuery?: (prompt: string) => void;
};

export const InsightsPanel: React.FC<InsightsPanelProps> = ({
  report,
  title = "Automated Insights",
  onRunQuery,
}) => {
  if (!report) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm text-slate-600">No insights generated yet.</div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-slate-100 px-2 py-0.5">
            Source: {report.source.toUpperCase()}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5">
            Rows: {report.summary.totalRows.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Overview
          </div>
          <ul className="space-y-1 text-sm text-slate-700">
            {report.overview.map((line, index) => (
              <li key={`overview-${index}`}>{line}</li>
            ))}
          </ul>
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Key insights
          </div>
          <ul className="space-y-1 text-sm text-slate-700">
            {report.insights.map((insight, index) => (
              <li
                key={`insight-${index}`}
                className="rounded-md bg-slate-50 px-3 py-2"
              >
                {insight}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Anomalies ({report.anomalies.length})
        </div>
        {report.anomalies.length === 0 ? (
          <p className="text-sm text-slate-600">No anomalies detected.</p>
        ) : (
          <ul className="space-y-1 text-sm text-slate-700">
            {report.anomalies.slice(0, 6).map((anomaly, index) => (
              <li key={`anomaly-${index}`} className="rounded-md bg-red-50 px-3 py-2">
                {anomaly.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {report.recommendedQuestions && report.recommendedQuestions.length > 0 ? (
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Suggested next questions
          </div>
          <div className="flex flex-wrap gap-2">
            {report.recommendedQuestions.map((prompt) =>
              onRunQuery ? (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onRunQuery(prompt)}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                >
                  {prompt}
                </button>
              ) : (
                <span
                  key={prompt}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                >
                  {prompt}
                </span>
              ),
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default InsightsPanel;
