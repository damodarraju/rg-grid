import React from "react";
import type { InsightReport } from "../insights/insightEngine";

export type InsightsPanelProps = {
  report: InsightReport | null;
  title?: string;
};

export const InsightsPanel: React.FC<InsightsPanelProps> = ({
  report,
  title = "Automated Insights",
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
      <h3 className="mb-3 text-sm font-semibold text-slate-800">{title}</h3>

      <div className="mb-4">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Key insights
        </div>
        <ul className="space-y-1 text-sm text-slate-700">
          {report.insights.map((insight, index) => (
            <li key={`insight-${index}`} className="rounded-md bg-slate-50 px-3 py-2">
              {insight}
            </li>
          ))}
        </ul>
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

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Dataset overview
        </div>
        <ul className="space-y-1 text-sm text-slate-700">
          {report.explanation.overview.map((line, index) => (
            <li key={`overview-${index}`}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default InsightsPanel;
