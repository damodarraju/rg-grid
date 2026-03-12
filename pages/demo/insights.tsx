import Link from "next/link";
import { useMemo } from "react";
import RGGrid from "@/components/RGGrid";
import { generateDeterministicSuggestions } from "@/ai/suggestionsEngine";
import { buildDatasetSchema } from "@/grid/columnManager";
import {
  analyticsLiteColumns,
  createAnalyticsDataset,
} from "@/demo/analyticsDemoData";

export default function InsightsDemoPage() {
  const data = useMemo(() => createAnalyticsDataset(260), []);
  const quickPrompts = useMemo(() => {
    const schema = buildDatasetSchema(data, analyticsLiteColumns);
    return generateDeterministicSuggestions(data, schema, 6);
  }, [data]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">RG Grid Insights Demo</h1>
        <div className="flex gap-3 text-sm text-blue-600">
          <Link href="/demo/ai-query">AI demo</Link>
          <Link href="/demo/nlq-query">Search demo</Link>
        </div>
      </div>

      <p className="text-sm text-slate-600">
        Charts are user-triggered in both modes. Turn AI on in the search bar to enable insights
        and dataset explanation, then use the buttons to analyze the current result.
      </p>

      <RGGrid
        data={data}
        columns={analyticsLiteColumns}
        title="Automated Insights + Anomaly Detection"
        defaultQueryMode="search"
        quickPrompts={quickPrompts}
        includeDynamicColumns={false}
        showQueryInput
        showInsights
        showCharts
      />
    </div>
  );
}
