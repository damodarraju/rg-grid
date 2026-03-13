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
- AI prompt plugin with local regex parser (natural language → typed grid actions)
- Dynamic column detection from grid schema
- Multi-step prompt actions (filter + sort + group + aggregate + limit)
- Rules engine (sync + async)
- Audit trail
- Workflow states + transitions
- Tree / hierarchical rows (accordion)
- Light / Dark theme
- Token-based design system
- Imperative plugin API registry

---

# 🆕 What's New (Analytics + Production Hardening)

- Added full AI-native analytics modules under `src/grid`, `src/ai`, `src/plugins`, `src/charts`, and `src/insights`.
- Added analytics-focused `RGGrid` component with deterministic `GridCommand[]` execution.
- Added prompt scope control (`auto`, `fresh`, `continue`) for reliable full-table vs follow-up behavior.
- Added smarter grouped result rendering: grouped dimension first, tree expansion with row-level detail.
- Added manual user-triggered insights and chart generation (button or imperative API).
- Added multi-provider AI query support (`openai`, `groq`, `gemini`, `huggingface`) with NLQ fallback.
- Added richer, consistent analytics demo dataset and expanded generic/complex prompt sets for all demos.
- Added analytics demo routes:
  - `/demo/ai-query`
  - `/demo/nlq-query`
  - `/demo/insights`
- Hardened production behavior with per-grid isolated state (no cross-instance Zustand leakage).
- Added API-first imperative methods for analytics operations (execute/append/query/chart/insight/history).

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
- AI-generated charts (manual trigger button / API)
- AI query suggestions engine (click-to-run prompts)
- Multi-provider AI support (`openai`, `groq`, `gemini`, `huggingface`)
- Conversational query history for follow-ups like `Only for Q3`

## Command Contract

All NLQ/AI results are translated to deterministic commands:

```ts
type GridCommand =
  | { type: "sort"; column: string; direction: "asc" | "desc" }
  | { type: "filter"; column: string; operator: string; value: any }
  | { type: "search"; query: string; columns?: string[] }
  | { type: "group"; column: string }
  | { type: "aggregate"; column: string; fn: "sum" | "avg" | "count" }
  | { type: "limit"; value: number };
```

Execution always runs through `src/grid/commandExecutor.ts`.

Imperative API stays API-first:

- `sort`, `filter`, `search`, `groupBy`, `aggregate`, `limit`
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

`RGGrid` installs plugins with `grid.use(plugin)` and ships built-ins:

- `aiQueryPlugin`
- `nlqPlugin`
- `ruleEnginePlugin`
- `insightsPlugin`
- `chartPlugin`

## Analytics Grid Quick Start

```tsx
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
  { key: "revenue", label: "Revenue" },
  { key: "quarter", label: "Quarter" },
];

export default function Page() {
  const apiRef = useRef<RGGridApi>(null);

  return (
    <AnalyticsRGGrid
      ref={apiRef}
      data={rows}
      columns={columns}
      defaultQueryMode="search"
      queryModes={["search", "ai"]}
      defaultProvider="openai"
      ai={{
        endpoint: "/api/ai-complete",
        allowNLQFallback: false,
      }}
      showQueryInput
      showInsights
      showCharts
    />
  );
}
```

### Unified query bar (Search ↔ AI)

`AnalyticsRGGrid` ships a single query bar UI with a toggle:

- **Search**: global text search over the current dataset (engine-level, affects charts/insights inputs).
- **AI**: structured analytics prompts (filters, groupBy, aggregates, sort, limit).

You can restrict modes via `queryModes`:

- `queryModes={["search"]}`: hide AI mode (search-only).
- `queryModes={["ai"]}`: hide search mode (AI-only).

Hide the bar entirely with `showQueryInput={false}` and build your own UI using the imperative API (`apiRef.current?.search(...)`, `apiRef.current?.runAIQuery(...)`).

### Quick prompts

Show clickable prompt chips (plain-English, not SQL) under the query bar:

- `quickPrompts={["Group by country then product", "Total revenue by country"]}`
- Pass `quickPrompts={[]}` to hide.
- If omitted, no prompts are shown (bring your own quick prompts, or generate them with `generateDeterministicSuggestions(...)`).
- SQL-looking prompts (e.g. `SELECT ...`) are ignored by the UI.

### Reset

The unified query bar includes a **Reset** button that returns the grid to its initial state (clears commands, selection, and AI query history).

- Hide it with `showResetButton={false}`.
- Imperative API: `apiRef.current?.reset()`.

## AI Configuration (API-first)

`AnalyticsRGGrid` is provider-agnostic. Integrate AI by either:

- Passing `ai.endpoint` (HTTP backend, defaults to `/api/ai-complete`)
- Passing a shared `ProviderManager` (recommended when you have multiple grids)

```ts
import { createDefaultProviderManager } from "@rg-grid/rg-grid";

const providerManager = createDefaultProviderManager("/api/ai-complete");
```

```tsx
<AnalyticsRGGrid
  data={rows}
  columns={columns}
  defaultQueryMode="ai"
  ai={{ providerManager, allowNLQFallback: false }}
/>
```

### Behavior toggles

- `ai.allowNLQFallback`: if `true`, AI mode can fall back to deterministic NLQ when the model fails/returns no commands.

### Endpoint contract

The default HTTP providers call `POST /api/ai-complete` with:

```json
{
  "provider": "openai",
  "request": {
    "systemPrompt": "...",
    "userPrompt": "...",
    "schema": { "columns": [{ "key": "country", "type": "string" }] }
  }
}
```

Return:

```json
{ "content": "..." }
```

`content` should be JSON text (no HTML) that matches the calling feature contract (query engine / insights / explain dataset).

#### Is this optional?

Yes. You only need an AI completion endpoint if you use **AI mode** or AI-backed features:

- AI query engine (`runAIQuery`)
- AI insights (`runInsights` / `generateInsightsWithAI`)
- AI dataset explanation (`explainDataset` / `explainDatasetWithAI`)

If you run search-only mode (`queryModes={["search"]}`) you do not need `/api/ai-complete`.

#### Default implementation in this repo (Next.js)

This demo app includes a reference implementation:

- `pages/api/ai-complete.ts`: validates `{ provider, request }`, calls the selected LLM provider using env vars, returns `{ content }`.
- `pages/api/ai-env-status.ts`: helper endpoint to confirm which provider keys are configured.

#### Implement your own backend

You can host this anywhere (Next.js, Express, Cloudflare Workers, etc.) as long as you keep the same request/response shape:

- Read `provider` (optional) and `request.systemPrompt` / `request.userPrompt` / `request.schema`.
- Call your LLM (or route to your internal AI service).
- Return `200` with `{ "content": "<model output>" }` (string recommended).
- On failure, return `{ "error": "..." }` with a non-200 status code.

#### Security notes

- Keep API keys **server-side**. Avoid `NEXT_PUBLIC_*` keys for production (they are exposed to the browser in Next.js).
- Add auth/rate limiting if this endpoint is exposed outside your network.

#### Protected endpoints (API keys / custom headers / cookies)

If your `/api/ai-complete` endpoint is protected, you can still use the built-in HTTP providers:

- **Cookie/session auth (same-origin)**: works by default in browsers (cookies are sent on same-origin requests).
- **Header auth (e.g. `Authorization`, `x-api-key`)**: build a `ProviderManager` with `createHttpProvider(...)` and pass a `fetchImpl` that injects headers.
- **Cross-origin cookies**: set `credentials: "include"` in your `fetchImpl` and configure CORS to allow credentials.

Example (inject an API key header):

```ts
import { ProviderManager, createHttpProvider } from "@rg-grid/rg-grid";

const endpoint = "/api/ai-complete";

const authedFetch: typeof fetch = (input, init) => {
  return fetch(input, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      "x-api-key": "<your-key>",
    },
  });
};

const providerManager = new ProviderManager({
  providers: [
    createHttpProvider("openai", endpoint, authedFetch),
    createHttpProvider("groq", endpoint, authedFetch),
    createHttpProvider("gemini", endpoint, authedFetch),
    createHttpProvider("huggingface", endpoint, authedFetch),
  ],
  activeProvider: "openai",
});
```

### AI query JSON contract

When `defaultQueryMode="ai"`, the model is prompted to return JSON like:

```json
{
  "filters": [{ "column": "country", "operator": "equals", "value": "USA" }],
  "groupBy": ["country", "product"],
  "aggregates": ["sum(revenue)", "avg(orders)"],
  "sort": { "column": "revenue", "direction": "desc" },
  "limit": 20,
  "chart": "bar",
  "insightHint": "Optional short sentence"
}
```

## AI Helper APIs (UI-agnostic)

All AI helpers return **data only** (JSON/strings) — the UI renders it.

- `explainDatasetWithAI(rows, schema, { providerManager, provider })` → `DatasetExplanation`
- `generateInsightsWithAI(rows, schema, { providerManager, provider })` → `InsightReport`
- `generateQuerySuggestions(rows, schema, { includeAI: true, includeDeterministic: false, providerManager, provider })` → `string[]`

## Deterministic NLQ (schema + data driven)

The NLQ parser is schema-aware. For value-only filters like `Only for USA`, pass value hints derived from your dataset:

```ts
import { buildNLQValueHints, parseNLQPrompt } from "@rg-grid/rg-grid";

const valueHints = buildNLQValueHints(rows, schema);
const result = parseNLQPrompt("Only for USA", { schema, valueHints });
```

`AnalyticsRGGrid` builds these hints automatically.

## Prompt Scope Behavior

- `Scope: Auto` infers follow-ups for prompts like `Only for Q3` and preserves prior intent.
- `Scope: New from full table` starts from raw dataset and ignores prior command context.
- `Scope: Continue current result` always merges with the current command/result context.

## Module Layout

- `src/grid/`: core engine, schema/column manager, row model, command execution
- `src/plugins/`: `nlqPlugin`, `aiQueryPlugin`, `insightsPlugin`, `chartPlugin`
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
Prompt -> NLQ or AI Provider -> JSON -> GridCommand[] -> commandExecutor
      -> Grid rows -> (optional manual) Insights/Anomaly + Chart generation -> UI panels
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

## AI Prompt Plugin

Use natural language prompts to apply structured grid actions (filter, sort, group, limit, aggregate) through a local rule-based parser.

Default behavior is fully local (no AI API call). The parser uses your grid column schema dynamically and supports multi-step prompts.
In local benchmarks, prompt parsing runs in sub-millisecond to low-millisecond time per query.

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid, aiPromptPlugin } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Customer = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  orders: number;
  date: string;
};

const columns: Column<Customer>[] = [
  { key: "customer", label: "Customer", sortable: true, showFilter: true },
  { key: "country", label: "Country", sortable: true, showFilter: true },
  { key: "revenue", label: "Revenue", sortable: true, align: "right" },
  { key: "orders", label: "Orders", sortable: true, align: "right" },
  { key: "date", label: "Date", sortable: true },
];

const data: Customer[] = [
  { id: 1, customer: "ACME Corp", country: "Germany", revenue: 120000, orders: 40, date: "2024-01-02" },
  { id: 2, customer: "Globex", country: "USA", revenue: 95000, orders: 28, date: "2024-02-10" },
  { id: 3, customer: "Initech", country: "Germany", revenue: 87000, orders: 35, date: "2024-03-14" },
  { id: 4, customer: "Umbrella", country: "UK", revenue: 143000, orders: 52, date: "2024-01-21" },
];

<RGGrid
  data={data}
  columns={columns}
  sortable
  pagination
  showSearchInput={false}
  plugins={[
    aiPromptPlugin(),
  ]}
/>;
```

`showSearchInput={false}` is recommended with `aiPromptPlugin()` so users see one unified query bar instead of both the default grid search input and prompt input.

### Prompt examples

- Top 10 \<dimension\> by \<metric\>
- \<metric\> by \<dimension\>
- Group by \<dimension\> then \<dimension\>
- \<metric\> \> 10000
- Only for \<value\>
- Sort by \<metric\> desc
- Show 20

### Action schema

```ts
type GridAction =
  | {
      type: "filter";
      column: string;
      operator: "equals" | ">" | "<" | ">=" | "<=" | "contains";
      value: unknown;
    }
  | { type: "sort"; column: string; direction: "asc" | "desc" }
  | { type: "group"; columns: string[] }
  | { type: "limit"; count: number }
  | { type: "aggregate"; column: string; fn: "sum" | "avg" | "min" | "max"; groupBy?: string };

type PromptResult = {
  actions: GridAction[];
  feedback: string[];
};
```

### Prompt result format

```json
{
  "actions": [
    { "type": "sort", "column": "revenue", "direction": "desc" },
    { "type": "limit", "count": 10 }
  ],
  "feedback": ["Sorted by revenue (desc)", "Showing top 10 rows"]
}
```

### Optional provider fallback

If parser rules do not match, you can optionally provide a fallback provider:

```ts
import { aiPromptPlugin } from "@rg-grid/rg-grid";
import type { AIProvider, GridSchema, PromptResult } from "@rg-grid/rg-grid";

const provider: AIProvider = {
  interpret: async (prompt: string, schema: GridSchema): Promise<PromptResult> => {
    // Custom AI integration
    return { actions: [], feedback: ["No actions returned."] };
  },
};

const plugin = aiPromptPlugin({ provider });
```

The provider is called only when local parsing returns no actionable match.

### Runtime engine toggle (Local NLQ vs AI fallback)

```tsx
const [engineMode, setEngineMode] = useState<"nlq" | "ai">("nlq");

const promptPlugin = aiPromptPlugin({
  provider: engineMode === "ai" ? provider : undefined,
});

<RGGrid
  data={data}
  columns={columns}
  showSearchInput={false}
  plugins={[promptPlugin]}
/>;
```

This gives users one table with a simple engine toggle, instead of maintaining separate pages.

### Parser utilities

You can also use parser APIs directly:

```ts
import {
  parsePrompt,
  validatePromptResult,
  DEFAULT_PROMPT_RULES,
  createPromptRuleContext,
} from "@rg-grid/rg-grid";
```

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
import { RGGrid, AdvancedTable, DarkLightModeSwitch } from "@rg-grid/rg-grid";

import {
  useFeaturePipeline,
  useTreeFeaturePlugin,
  useFilteringFeaturePlugin,
  useSortingFeaturePlugin,
  useRowReorderFeaturePlugin,
  usePaginationFeaturePlugin,
  useRulesPlugin,
  useAuditPlugin,
  useWorkflowPlugin,
  aiPromptPlugin,
  parsePrompt,
  validatePromptResult,
  buildFeedbackFromActions,
  DEFAULT_PROMPT_RULES,
  createPromptRuleContext,
  openAIProvider,
  groqProvider,
  geminiProvider,
  huggingFaceProvider,
  resolveAIProviderFromEnv,
  createAIProviderFromEnv,
} from "@rg-grid/rg-grid";

import type {
  RGGridProps,
  RGGridHandle,
  Column,
  FeaturePlugin,
  TreeConfig,
  Rule,
  AuditLog,
  WorkflowConfig,
  AIAggregateAction,
  GridAction,
  PromptResult,
  PromptRule,
  PromptRuleContext,
  PromptRuleAccumulator,
  AIProvider,
  AIResponse,
  AIProviderRequest,
  SupportedAIProvider,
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

# 🧪 AI Prompt Table (End-to-End Example)

Copy-paste this page to get a working table with the AI prompt bar:

In this repo, a ready-to-run page is available at `/ai-prompt-demo`.
It uses one table with a prompt-engine toggle:
- `Local NLQ`: parser-only mode (no AI API calls)
- `AI fallback`: local parser first, then provider fallback when no rule matches

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid, aiPromptPlugin } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Customer = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  orders: number;
  date: string;
};

const customerColumns: Column<Customer>[] = [
  { key: "customer", label: "Customer", sortable: true, showFilter: true },
  { key: "country", label: "Country", sortable: true, showFilter: true },
  { key: "revenue", label: "Revenue", sortable: true, align: "right" },
  { key: "orders", label: "Orders", sortable: true, align: "right" },
  { key: "date", label: "Date", sortable: true },
];

const customerData: Customer[] = [
  { id: 1, customer: "ACME Corp", country: "Germany", revenue: 120000, orders: 40, date: "2024-01-02" },
  { id: 2, customer: "Globex", country: "USA", revenue: 95000, orders: 28, date: "2024-02-10" },
  { id: 3, customer: "Initech", country: "Germany", revenue: 87000, orders: 35, date: "2024-03-14" },
  { id: 4, customer: "Umbrella", country: "UK", revenue: 143000, orders: 52, date: "2024-01-21" },
];

export default function AIPromptTablePage() {
  return (
    <RGGrid
      data={customerData}
      columns={customerColumns}
      defaultPageSize={10}
      sortable
      pagination
      showSearchInput={false}
      rowReorderable
      showRowDragHandle
      getRowId={(row) => row.id}
      plugins={[aiPromptPlugin()]}
    />
  );
}
```
