# @rg-grid/rg-grid

RGGrid is a React + TypeScript data grid for internal tools and business apps.

This repo contains:
- A publishable library package (`@rg-grid/rg-grid`)
- A Next.js demo app for local development
- An AI-native analytics layer built on top of the core grid engine

Live demo: https://rg-grid.vercel.app/

## Why RGGrid

- Deterministic, plugin-based data pipeline
- Core grid features: sorting, filtering, pagination, resizing, row/column reorder, editable cells
- Advanced features: rules engine, audit trail, workflow states, tree rows
- Analytics features: Search/AI query modes, chart generation, insights, dataset explanation
- Provider-agnostic AI support: `openai`, `groq`, `gemini`, `huggingface`

## Install

```bash
npm install @rg-grid/rg-grid react react-dom
```

```tsx
import "@rg-grid/rg-grid/styles.css";
```

## Quick Start: Core Grid (`RGGrid`)

Use `RGGrid` when you want the classic table API with optional plugins.

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid, type Column } from "@rg-grid/rg-grid";

type Account = {
  id: number;
  company: string;
  owner: string;
  mrr: number;
  status: "draft" | "review" | "approved" | "rejected";
};

const columns: Column<Account>[] = [
  { key: "id", label: "ID", width: 80, sortable: true, align: "center" },
  { key: "company", label: "Company", sortable: true, showFilter: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "mrr", label: "MRR", sortable: true, align: "right" },
  { key: "status", label: "Status", sortable: true, showFilter: true },
];

const rows: Account[] = [
  { id: 1, company: "Northwind", owner: "Ava", mrr: 12000, status: "review" },
  { id: 2, company: "Nimbus", owner: "Noah", mrr: 5200, status: "draft" },
];

export default function Page() {
  return (
    <RGGrid
      data={rows}
      columns={columns}
      sortable
      pagination
      defaultPageSize={10}
      rowReorderable
      showRowDragHandle
      getRowId={(row) => row.id}
    />
  );
}
```

## Quick Start: Analytics Grid (`AnalyticsRGGrid`)

Use `AnalyticsRGGrid` for a unified query bar (Search/AI), commands, insights, and chart workflows.

```tsx
import "@rg-grid/rg-grid/styles.css";
import { useRef } from "react";
import {
  AnalyticsRGGrid,
  type RGGridApi,
  type GridColumnDefinition,
} from "@rg-grid/rg-grid";

type Row = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
};

const columns: GridColumnDefinition<Row>[] = [
  { key: "customer", label: "Customer" },
  { key: "country", label: "Country" },
  { key: "revenue", label: "Revenue", aggregatable: true },
  { key: "quarter", label: "Quarter" },
];

const data: Row[] = [
  { id: 1, customer: "Acme", country: "USA", revenue: 120000, quarter: "Q1" },
  { id: 2, customer: "Globex", country: "Germany", revenue: 98000, quarter: "Q2" },
];

export default function Page() {
  const apiRef = useRef<RGGridApi>(null);

  return (
    <AnalyticsRGGrid
      ref={apiRef}
      data={data}
      columns={columns}
      defaultQueryMode="search"
      queryModes={["search", "ai"]}
      defaultProvider="openai"
      ai={{ endpoint: "/api/ai-complete", allowNLQFallback: false }}
      showQueryInput
      showInsights
      showCharts
    />
  );
}
```

## AI Integration

### Endpoint contract

`AnalyticsRGGrid` can use a shared provider manager or an HTTP endpoint.

Default endpoint:
- `POST /api/ai-complete`

Request shape:

```json
{
  "provider": "openai",
  "request": {
    "systemPrompt": "...",
    "userPrompt": "...",
    "schema": {
      "columns": [{ "key": "country", "type": "string" }]
    }
  }
}
```

Response shape:

```json
{ "content": "..." }
```

Reference implementation in this repo:
- `pages/api/ai-complete.ts`
- `pages/api/ai-env-status.ts`

### Environment variables

Use `.env` for local development. Keep API keys server-side for production.

```bash
AI_PROVIDER=openai
NEXT_PUBLIC_AI_PROVIDER=openai

OPENAI_API_KEY=<your-openai-key>
GROQ_API_KEY=<your-groq-key>
GEMINI_API_KEY=<your-gemini-key>
HUGGINGFACE_API_KEY=<your-huggingface-key>

NEXT_PUBLIC_OPENAI_API_KEY=<optional-local-demo-only>
NEXT_PUBLIC_GROQ_API_KEY=<optional-local-demo-only>
NEXT_PUBLIC_GEMINI_API_KEY=<optional-local-demo-only>
NEXT_PUBLIC_HUGGINGFACE_API_KEY=<optional-local-demo-only>
```

## Local Development (This Repo)

```bash
npm install
npm run dev
```

Open:
- `http://localhost:3000/`
- `http://localhost:3000/demo`
- `http://localhost:3000/demo/ask-your-data`
- `http://localhost:3000/demo/ai-query`
- `http://localhost:3000/demo/nlq-query`
- `http://localhost:3000/demo/insights`

## Scripts

- `npm run dev` - run Next.js dev server
- `npm run build` - build Next.js app
- `npm run start` - start Next.js production server
- `npm run lint` - run ESLint
- `npm run build:lib` - build package artifacts (`dist/*`) with `tsup` + CSS

## Public API Highlights

Core grid:
- `RGGrid`
- `AdvancedTable` (legacy alias)
- `DarkLightModeSwitch`

Analytics grid:
- `AnalyticsRGGrid`
- `RGGridApi`
- `AiQueryInput`
- `AiSuggestions`
- `InsightsPanel`

AI/provider utilities:
- `ProviderManager`
- `createDefaultProviderManager`
- `createHttpProvider`
- `createOpenAIProvider`
- `createGroqProvider`
- `createGeminiProvider`
- `createHuggingFaceProvider`
- `generateQuerySuggestions`
- `generateDeterministicSuggestions`

Grid engine and plugins:
- `createCoreEngine`
- `executeCommands`
- `createGridInstance`
- `aiQueryPlugin`, `nlqPlugin`, `insightsPlugin`, `chartPlugin`, `ruleEnginePlugin`

Insights/charts:
- `generateChartConfig`, `generateChartFromCommands`
- `generateInsights`, `generateInsightsWithAI`
- `explainDataset`, `explainDatasetWithAI`
- `detectAnomalies`

Full export surface: `src/index.ts`

## Architecture

- Overview: `docs/architecture.md`
- Pipeline: Raw rows -> core engine -> feature/plugins -> render model

## License

MIT
