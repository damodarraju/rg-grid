# @rg-grid/rg-grid

**RGGrid** is a production-grade **React + TypeScript data grid** built for internal tools and business applications.

It follows an **API-first, logic-first architecture** — all behavior runs through deterministic feature plugins, while the UI remains a thin, replaceable render layer.

No wrapper components. No hidden magic. Fully extensible.

---

## 🌐 Live Demo

👉 https://rg-grid.vercel.app/

---

# 🚀 Quick Start

## Install

```bash
npm install @rg-grid/rg-grid
npm install react react-dom
```

## Import Styles

```ts
import "@rg-grid/rg-grid/styles.css";
```

Tailwind is **not required** in consumer applications.

---

## Basic Usage

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Account = {
  id: number;
  company: string;
  owner: string;
  mrr: number;
  status: "draft" | "review" | "approved" | "rejected";
};

const columns: Column<Account>[] = [
  { key: "id", label: "ID", sortable: true, width: 80, align: "center" },
  { key: "company", label: "Company", sortable: true, showFilter: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "mrr", label: "MRR", sortable: true, align: "right" },
  { key: "status", label: "Status", sortable: true, showFilter: true },
];

const data: Account[] = [
  { id: 1, company: "Northwind", owner: "Ava", mrr: 12000, status: "review" },
  { id: 2, company: "Nimbus", owner: "Noah", mrr: 5200, status: "draft" },
];

export default function Page() {
  return (
    <RGGrid
      data={data}
      columns={columns}
      defaultPageSize={10}
      sortable
      resizable
      pagination
      rowReorderable
      showRowDragHandle
      getRowId={(row) => row.id}
    />
  );
}
```

---

# ✨ Feature Highlights

### Core Grid

- Sorting
- Column + global filtering
- Pagination
- Column resizing
- Column reordering (drag & drop)
- Row reordering
- Editable cells
- URL state sync (`page`, `pageSize`)
- SSR-safe behavior

### Advanced Features

- Deterministic plugin system
- NLQ parser plugin (schema-aware, deterministic)
- AI query plugin with JSON validation, retry, and NLQ fallback
- Command safety guard (schema checks + limit caps)
- Conversational query history for follow-ups
- Dynamic column detection from grid schema
- Rules engine (sync + async)
- Audit trail
- Workflow states + transitions
- Tree / hierarchical rows (accordion)
- Light / Dark theme
- Token-based design system
- Imperative plugin API registry

---

# 🧱 Core vs Analytics

- `RGGrid` is the core grid: sorting, filtering, pagination, row/column models, and feature plugins only.
- `RGGridAnalytics` composes the analytics layer and auto-installs `analyticsSuite`.
- Core `RGGrid` does not import any AI modules.

---

# 🆕 What's New (Analytics + Production Hardening)

- Unified on a single deterministic `GridCommand` type across AI, NLQ, and engine execution.
- Added `commandGuard` safety checks before execution (schema-aware, limit caps, supported ops).
- Added query history store with `fresh` and `continue` scopes for conversational follow-ups.
- AI query pipeline now validates JSON, retries once on validation failure, and falls back to NLQ parsing.
- AI responses are schema-aware and must not include JSX/HTML/table/column definitions.
- AI chart requests return chart configuration only and follow a deterministic chart pipeline.
- `RGGridAnalytics` composes the analytics plugins automatically; core `RGGrid` stays AI-free.
- Plugins standardized on the `GridPlugin` interface and install via `grid.use(plugin)`.

---

# 🧠 Architecture

Full guide:  
📄 `docs/architecture.md`

---

# 🤖 AI-Native Analytics Layer (New)

This project now includes an AI-native analytics layer on top of RG Grid with:

- Natural Language Query (deterministic parser)
- AI query engine (schema-aware JSON output)
- On-demand insights (manual trigger button / API)
- Explain Dataset (summary stats + AI narrative)
- Anomaly detection (mean/std-dev/z-score + sudden deltas)
- AI-generated charts (chart config only → deterministic chart generator → Recharts renderer; charts do not mutate grid state)
- AI query suggestions engine (click-to-run prompts)
- Multi-provider AI support (`openai`, `groq`, `gemini`, `huggingface`)
- Conversational query history for follow-ups like `Only for Q3`

## Command Contract

All NLQ/AI results are translated to deterministic commands.
The canonical type lives in `src/grid/gridCommands.ts`:

```ts
type GridCommand =
  | { type: "sort"; column: string; direction: "asc" | "desc" }
  | { type: "filter"; column: string; operator: string; value: unknown }
  | { type: "group"; column: string }
  | { type: "aggregate"; column: string; fn: "sum" | "avg" | "count" }
  | { type: "limit"; value: number };
```

Execution always runs through `src/grid/commandExecutor.ts`.

Command safety is enforced before execution:

- `src/grid/commandGuard.ts` drops unsafe commands (unknown columns, invalid limit, unsupported ops).
- `commandExecutor` is the only place where commands affect the grid engine.

Chart requests use a separate, deterministic contract:

```ts
type AIChartConfig = {
  chart: "bar" | "line" | "pie" | "area" | "scatter" | "graph";
  groupBy?: string;
  metric?: string; // sum(column) | avg(column) | count(column)
};
```

Imperative API stays API-first:

- `sort`, `filter`, `groupBy`, `aggregate`, `limit`
- `execute` / `append`
- `runNLQ` / `runAIQuery`
- `generateChart` / `runInsights`
- `explainDataset`
- `getSnapshot`, `getChart`, `getInsights`, `getQueryHistory`

Plugin runtime is API-first:

```ts
export interface GridPlugin {
  name: string;
  install(grid: GridInstance): void;
}
```

Plugins must interact through the grid API and must not mutate internal grid state.

`RGGridAnalytics` installs plugins with `grid.use(plugin)` and ships built-ins:

- `aiQueryPlugin`
- `nlqPlugin`
- `ruleEnginePlugin`
- `insightsPlugin`
- `chartPlugin`
- `analyticsSuite` (one-shot orchestrator)

## Minimal Setup + Feature Toggles

Use `RGGridAnalytics` with `analyticsFeatures` to enable/disable capabilities without custom wiring:

```tsx
<RGGridAnalytics
  data={rows}
  columns={columns}
  analyticsFeatures={{
    ruleEngine: true,
    nlq: true,
    aiQuery: true,
    charts: true,
    insights: true,
    explainDataset: true,
    suggestions: true,
  }}
/>
```

`analyticsFeatures` flags:

- `ruleEngine`
- `nlq`
- `aiQuery`
- `charts`
- `insights`
- `explainDataset`
- `suggestions`

You can inject custom plugins via `analyticsPlugins` while keeping built-in suite behavior.

## AI Provider Keys

AI mode uses the server route `pages/api/ai-complete.ts`.
Add keys in `.env.local`:

```bash
AI_PROVIDER=openai
OPENAI_API_KEY=your_openai_key
GROQ_API_KEY=your_groq_key
GEMINI_API_KEY=your_gemini_key
HUGGINGFACE_API_KEY=your_huggingface_key
```

Optional default provider for UI selection:

```bash
NEXT_PUBLIC_AI_PROVIDER=openai
```

When AI keys are missing for a provider, deterministic NLQ still works.

## Analytics Grid Quick Start

```tsx
import { useRef } from "react";
import {
  RGGridAnalytics,
  type RGGridAnalyticsApi,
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
  { key: "revenue", label: "Revenue" },
  { key: "quarter", label: "Quarter" },
];

export default function Page() {
  const apiRef = useRef<RGGridAnalyticsApi>(null);

  return (
    <RGGridAnalytics
      ref={apiRef}
      data={rows}
      columns={columns}
      defaultQueryMode="ai"
      defaultProvider="openai"
      promptSuggestions={[
        "Top 10 customers by revenue",
        "Revenue by country",
        "Only for Q3",
      ]}
      showQueryInput
      showInsights
      showCharts
    />
  );
}
```

## Advanced Suite Configuration

```tsx
import {
  RGGridAnalytics,
  createDefaultProviderManager,
} from "@rg-grid/rg-grid";

const providerManager = createDefaultProviderManager("/api/ai-complete");

<RGGridAnalytics
  data={rows}
  columns={columns}
  aiProviderManager={providerManager}
  aiMaxHistory={20}
  analyticsFeatures={{
    ruleEngine: true,
    nlq: true,
    aiQuery: true,
    charts: true,
    insights: true,
    explainDataset: true,
    suggestions: true,
  }}
  analyticsPlugins={[
    // optional custom plugins
  ]}
/>;
```

## Prompt Scope Behavior

- `Scope: Auto` infers follow-ups for prompts like `Only for Q3` and preserves prior intent.
- `Scope: New from full table` starts from raw dataset and ignores prior command context.
- `Scope: Continue current result` always merges with the current command/result context.
- Internally, query history appends commands for `continue` and resets for `fresh`.

## Module Layout

- `src/grid/`: core engine, schema/column manager, row model, command guard, command execution, query history
- `src/plugins/`: `analyticsSuite`, `nlqPlugin`, `aiQueryPlugin`, `insightsPlugin`, `chartPlugin`, `ruleEnginePlugin`
- `src/ai/`: provider manager + provider adapters + prompt/response pipeline
- `src/charts/`: chart generation + Recharts renderer
- `src/insights/`: business insights + anomaly detection + dataset explanation
- `src/components/`: `RGGrid`, `AiQueryInput`, `InsightsPanel`
- `pages/demo/`: live demos
  - `/demo/ai-query`
  - `/demo/nlq-query`
  - `/demo/insights`

## Data Flow

```text
NLQ:
Prompt -> nlqParser -> GridCommand[] -> commandGuard -> commandExecutor

AI (commands):
Prompt -> AI Provider -> validateAIResponse -> queryTranslator -> GridCommand[]
     -> commandGuard -> commandExecutor
     -> if validation fails: retry once, then fallback to NLQ parser

AI (charts):
Prompt -> AI Provider -> validateAIResponse -> chartGenerator -> chartRenderer (Recharts)
```

## Demo Usage

Run:

```bash
npm run dev
```

Open:

- `http://localhost:3000/demo/ai-query`
- `http://localhost:3000/demo/nlq-query`
- `http://localhost:3000/demo/insights`

In demos, insights and charts render only after clicking `Run Insights` / `Generate Chart`.

### Deterministic Data Pipeline

```
Raw Data
   ↓
CoreRow
   ↓
Feature Plugins (ordered, priority-based)
   ↓
ViewRow
   ↓
Render Layer
```

RGGrid is designed so **features compose cleanly without wrappers**.

---

# 🔎 Common Usage Patterns

## Rules Engine

```tsx
import type { Rule } from "@rg-grid/rg-grid";

const rules: Rule<Account>[] = [
  {
    column: "mrr",
    condition: (value) => Number(value) < 0,
    action: "error",
    message: "MRR cannot be negative",
  },
];

<RGGrid data={data} columns={columns} rules={rules} />;
```

Supports sync + async validations.

---

## Audit + Imperative API

```tsx
import { useRef } from "react";
import { RGGrid } from "@rg-grid/rg-grid";
import type { RGGridHandle } from "@rg-grid/rg-grid";

const gridRef = useRef<RGGridHandle>(null);

<RGGrid
  ref={gridRef}
  data={data}
  columns={columns}
  editable
  audit={{ enabled: true, getUser: () => "ops@rggrid.com" }}
  showRecentEdits
/>;

const logs = gridRef.current?.getAuditLogs?.() ?? [];
const auditApi = gridRef.current?.getPlugin?.("audit");
const sameLogs = auditApi?.getAuditLogs?.() ?? [];
```

---

## Workflow

```tsx
const workflow = {
  column: "status",
  states: ["draft", "review", "approved", "rejected"],
  transitions: {
    draft: ["review"],
    review: ["approved", "rejected"],
    rejected: ["review"],
  },
};

<RGGrid
  data={data}
  columns={columns}
  workflow={workflow}
  onStateChange={(row, state) => {
    console.log("workflow changed", row, state);
  }}
/>;
```

---

## NLQ + AI Query

For analytics, prefer `RGGridAnalytics` which installs the full suite automatically.
For lower-level usage, the NLQ parser can be used directly:

```ts
import { createNLQPlugin } from "@rg-grid/rg-grid";

const nlq = createNLQPlugin();
const result = nlq.parse("Top 10 customers by revenue", {
  schema,
  previousCommands: [],
});
```

AI query results are schema-aware, JSON-only, and translate to `GridCommand[]`.
The AI pipeline validates responses, retries once on validation errors, and falls back to NLQ parsing if needed.
AI responses must not include JSX, HTML, table definitions, or column definitions.

---

# 🌳 Tree / Hierarchical Rows

Fully compatible with sorting, filtering, pagination, and row reordering.

## Flat Structure (Manager → Employee)

```tsx
type Employee = {
  id: number;
  managerId?: number;
  name: string;
  role: string;
};

<RGGrid
  data={employees}
  columns={columns}
  tree={{
    getId: (row) => row.id,
    getParentId: (row) => row.managerId,
    defaultExpanded: false,
  }}
/>;
```

## Nested Structure (Album → Tracks)

```tsx
<RGGrid
  data={albums}
  columns={columns}
  tree={{
    childrenKey: "tracks",
    getId: (row) => row.id,
    defaultExpanded: true,
    indentSize: 16,
  }}
/>
```

---

# 🎨 Theming

### Options

- `theme="light"` or `theme="dark"`
- Wrapper classes: `.rg-theme-light` / `.rg-theme-dark`
- Disable built-in switch: `showThemeSwitch={false}`

```tsx
<div className="rg-theme-dark">
  <RGGrid data={data} columns={columns} showThemeSwitch={false} />
</div>
```

---

# 📦 Main Exports

```ts
import {
  RGGrid,
  RGGridAnalytics,
  AdvancedTable,
  DarkLightModeSwitch,
} from "@rg-grid/rg-grid";

import {
  createCoreEngine,
  createGridInstance,
  analyticsSuite,
  nlqPlugin,
  aiQueryPlugin,
  insightsPlugin,
  chartPlugin,
  ruleEnginePlugin,
  createNLQPlugin,
  createAIQueryPlugin,
  createDefaultProviderManager,
  buildAIQueryRequest,
  validateAIResponse,
  translateAIResponse,
  generateChartConfig,
  ChartRenderer,
} from "@rg-grid/rg-grid";

import type {
  RGGridProps,
  RGGridAnalyticsProps,
  RGGridAnalyticsApi,
  GridCommand,
  GridCommandBatch,
  GridSchemaColumn,
  GridPlugin,
  GridInstance,
} from "@rg-grid/rg-grid";
```

---

# 🛡 SSR & Framework Support

- SSR safe (Next.js compatible)
- No hard dependency on router
- URL sync uses `window.history.replaceState`
- Browser APIs guarded (`window`, `localStorage`)

---

# 💡 Design Principles

- API-first
- Logic-first
- Deterministic behavior
- No wrapper components
- Plugin extensibility
- Enterprise-ready
- Composable features

---

# ☕ Support Development

If RGGrid helps your team:

👉 https://buymeacoffee.com/rajugundu

---

# 🧪 RGGridAnalytics (End-to-End Example)

```tsx
import { useRef } from "react";
import {
  RGGridAnalytics,
  type RGGridAnalyticsApi,
  type GridColumnDefinition,
} from "@rg-grid/rg-grid";

type Customer = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
};

const columns: GridColumnDefinition<Customer>[] = [
  { key: "customer", label: "Customer" },
  { key: "country", label: "Country" },
  { key: "revenue", label: "Revenue" },
  { key: "quarter", label: "Quarter" },
];

export default function AnalyticsPage() {
  const apiRef = useRef<RGGridAnalyticsApi>(null);

  return (
    <RGGridAnalytics
      ref={apiRef}
      data={rows}
      columns={columns}
      defaultQueryMode="ai"
      defaultProvider="openai"
      promptSuggestions={["Top 10 customers by revenue", "Only for Q3"]}
      analyticsFeatures={{
        ruleEngine: true,
        nlq: true,
        aiQuery: true,
        charts: true,
        insights: true,
        explainDataset: true,
        suggestions: true,
      }}
      showQueryInput
      showCharts
      showInsights
    />
  );
}
```
