import Link from "next/link";
import { useMemo } from "react";
import RGGridAnalytics from "@/components/RGGridAnalytics";
import {
  analyticsColumns,
  createAnalyticsDataset,
  demoPromptSets,
} from "@/demo/analyticsDemoData";

const AI_COMPLEX_PROMPTS = [
  ...demoPromptSets.generic,
  ...demoPromptSets.complex,
  ...demoPromptSets.followUps,
  ...demoPromptSets.chartIdeas,
];

export default function AIDemoPage() {
  const data = useMemo(() => createAnalyticsDataset(240), []);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">RG Grid AI Query Demo</h1>
        <div className="flex gap-3 text-sm text-blue-600">
          <Link href="/demo/nlq-query">NLQ demo</Link>
          <Link href="/demo/insights">Insights demo</Link>
        </div>
      </div>

      <p className="text-sm text-slate-600">
        AI mode supports provider-backed structured commands with conversational follow-up context.
        Use Scope to control fresh vs continuation, then generate chart/insights manually with the
        action buttons.
      </p>

      <RGGridAnalytics
        data={data}
        columns={analyticsColumns}
        title="AI Query Engine"
        defaultQueryMode="ai"
        defaultProvider="openai"
        promptSuggestions={AI_COMPLEX_PROMPTS}
        showQueryInput
        showInsights
        showCharts
      />
    </div>
  );
}
