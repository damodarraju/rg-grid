import Link from "next/link";
import { useMemo } from "react";
import RGGridAnalytics from "@/components/RGGridAnalytics";
import {
  analyticsColumns,
  createAnalyticsDataset,
  demoPromptSets,
} from "@/demo/analyticsDemoData";

const INSIGHTS_PROMPTS = [
  ...demoPromptSets.generic,
  ...demoPromptSets.complex,
  ...demoPromptSets.chartIdeas,
];

export default function InsightsDemoPage() {
  const data = useMemo(() => createAnalyticsDataset(260), []);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">RG Grid Insights Demo</h1>
        <div className="flex gap-3 text-sm text-blue-600">
          <Link href="/demo/ai-query">AI demo</Link>
          <Link href="/demo/nlq-query">NLQ demo</Link>
        </div>
      </div>

      <p className="text-sm text-slate-600">
        Insights and charts are user-triggered. Apply prompt commands first, then use the buttons
        to run anomaly detection/insight analysis and chart generation for the current result.
      </p>

      <RGGridAnalytics
        data={data}
        columns={analyticsColumns}
        title="Automated Insights + Anomaly Detection"
        defaultQueryMode="nlq"
        promptSuggestions={INSIGHTS_PROMPTS}
        showQueryInput
        showInsights
        showCharts
      />
    </div>
  );
}
