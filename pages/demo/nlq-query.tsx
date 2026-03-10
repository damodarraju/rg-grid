import Link from "next/link";
import { useMemo } from "react";
import RGGridAnalytics from "@/components/RGGridAnalytics";
import {
  analyticsColumns,
  createAnalyticsDataset,
  demoPromptSets,
} from "@/demo/analyticsDemoData";

const NLQ_COMPLEX_PROMPTS = [
  ...demoPromptSets.generic,
  ...demoPromptSets.complex,
  ...demoPromptSets.followUps,
];

export default function NLQDemoPage() {
  const data = useMemo(() => createAnalyticsDataset(220), []);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">RG Grid NLQ Demo</h1>
        <div className="flex gap-3 text-sm text-blue-600">
          <Link href="/demo/ai-query">AI demo</Link>
          <Link href="/demo/insights">Insights demo</Link>
        </div>
      </div>

      <p className="text-sm text-slate-600">
        Deterministic parser demo for generic and multi-step prompts. Use Scope to run a fresh
        query or continue the current result set. Charts and insights are generated only when you
        click the action buttons.
      </p>

      <RGGridAnalytics
        data={data}
        columns={analyticsColumns}
        title="Deterministic Natural Language Query"
        defaultQueryMode="nlq"
        promptSuggestions={NLQ_COMPLEX_PROMPTS}
        showQueryInput
        showInsights
        showCharts
      />
    </div>
  );
}
