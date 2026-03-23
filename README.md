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
- Standard + AI search modes
- URL state sync (`page`, `pageSize`)
- SSR-safe behavior

### Advanced Features

- Deterministic plugin system
- Rules engine (sync + async)
- Audit trail
- Workflow states + transitions
- Tree / hierarchical rows (accordion)
- Pluggable AI search executor + model selector
- Deterministic AI plan validation/execution (`filter`, `groupBy`, `metrics`, `sort`, `limit`, `topNPerGroup`, `dateBuckets`)
- Auto presentation mode (`table`, `tree-group`, `pivot`) with UI hints
- Search as a plugin (built-in toolbar on/off, fully external search UI supported)
- Light / Dark theme
- Token-based design system
- Imperative plugin API registry

---

# 🧠 Architecture

Full guide:  
📄 `docs/architecture.md`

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

## AI Search (Toggle + Models + Custom Executor)

```tsx
import { RGGrid } from "@rg-grid/rg-grid";
import type { AISearchExecutor, AISearchResult, SearchConfig } from "@rg-grid/rg-grid";

const aiExecutor: AISearchExecutor<Account> = async ({
  query,
  model,
  rows,
  columns,
}) => {
  const res = await fetch("/api/ai/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, model, rows, columns }),
  });

  if (!res.ok) {
    throw new Error(`AI search failed: ${res.status}`);
  }

  return (await res.json()) as AISearchResult;
};

const search: SearchConfig<Account> = {
  defaultMode: "standard",
  standardPlaceholder: "Search accounts…",
  standard: {
    matcher: (row, query) =>
      [row.company, row.owner, row.region, row.plan]
        .join(" ")
        .toLowerCase()
        .includes(query),
  },
  ai: {
    enabled: true,
    defaultModel: "openai/gpt-5-mini",
    models: [
      { id: "openai/gpt-5-mini", label: "OpenAI · GPT-5 mini" },
      { id: "groq/llama-3.3-70b-versatile", label: "Groq · Llama 3.3 70B Versatile" },
      { id: "gemini/gemini-1.5-flash", label: "Gemini · 1.5 Flash" },
      {
        id: "huggingface/meta-llama/Meta-Llama-3-8B-Instruct",
        label: "Hugging Face · Llama 3 8B Instruct",
      },
    ],
    executor: aiExecutor,
    enablePlanExecution: true,
    placeholderPrompts: [
      "Explain this dataset in plain language",
      "Group by country -> plan and show MRR + seats",
      "Top companies by MRR",
      "Show churn-risk accounts by region",
    ],
    placeholderIntervalMs: 2800,
    runButtonLabel: "Run AI Query",
    applyRowFilter: true,
  },
};

<RGGrid data={data} columns={columns} search={search} />;
```

`search.standard.matcher` replaces built-in global search behavior.

`search.ai.executor` lets you plug in any AI/search backend (OpenAI, internal service, vector search, etc.) while preserving RGGrid plugin composition.

`search.ai.enablePlanExecution` enables deterministic plan execution on top of LLM output.

`Clear AI result` resets AI result state and clears the AI query input.

### Demo API Route Env Setup

For the included Next.js demo endpoint (`pages/api/ai/search.ts`), configure one or more keys:

```bash
OPENAI_API_KEY=...
GROQ_API_KEY=...
GEMINI_API_KEY=...
HUGGINGFACE_API_KEY=...
# Optional default provider when model prefix is omitted:
AI_PROVIDER=openai
# Optional provider timeout in milliseconds (default: 18000, max: 60000):
AI_PROVIDER_TIMEOUT_MS=18000
# Optional API route rate limit (per IP per minute) for /api/ai/search:
AI_API_RATE_LIMIT_MAX=120
# Standalone backend URL for remote querying:
NEXT_PUBLIC_RGGRID_BACKEND_URL=http://localhost:8080
```

### Production Readiness Notes

- AI provider calls are timeout-bound to avoid hanging requests.
- Provider output is quality-scored against query intent (`group`, `rank`, `filter`, `explain`).
- If coverage is weak or incomplete, RGGrid auto-applies deterministic smart fallback so users still get structured results.
- Response metadata includes decision diagnostics (`resolution`, `qualityScore`, `qualityBlockers`, `providerError`).
- Keep provider keys server-side only; do not expose secrets in `NEXT_PUBLIC_*` variables.
- Backend API applies security headers, request/body limits, per-route rate limits, and graceful shutdown handling.
- Frontend remote requests use timeout + retry guards for better resilience.

## Standalone Backend Repo (100k+)

A separate backend repo now exists in this workspace:

- `backend-api/`

It provides:

- `GET /health`
- `POST /api/v1/query`
- `POST /api/v1/ai/search`
- `POST /api/v1/perf`

Run backend:

```bash
cd backend-api
npm install
npm run dev
```

Frontend integration env:

```bash
NEXT_PUBLIC_RGGRID_BACKEND_URL=http://localhost:8080
```

Open frontend page:

- `/backend-demo`

### Production Deployment (Docker Compose)

```bash
docker compose -f docker-compose.prod.yml up --build
```

Services:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8080`

## Search as a Plugin (Bring Your Own Search UI)

```tsx
const [query, setQuery] = useState("");
const [searchEnabled, setSearchEnabled] = useState(true);

<RGGrid
  data={data}
  columns={columns}
  search={{
    enabled: searchEnabled,
    showToolbar: false, // hide built-in toolbar
    standard: {
      query, // externally controlled query
      onQueryChange: setQuery,
      matcher: (row, normalizedQuery) =>
        [row.company, row.owner, row.region, row.plan]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery),
    },
  }}
/>;
```

Use this pattern when product teams want custom placement/styling of search controls, or want to swap in their own search orchestration.

## Remote Data Source (Phase 1 for 100k+ Scale)

Use `remoteDataSource` to move filtering/sorting/pagination to the backend and keep browser memory bounded.

```tsx
import type {
  RemoteDataRequest,
  RemoteDataResult,
  RemoteDataSource,
} from "@rg-grid/rg-grid";

const remoteDataSource: RemoteDataSource<Account> = {
  fetchRows: async (
    request: RemoteDataRequest,
    { signal },
  ): Promise<RemoteDataResult<Account>> => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_RGGRID_BACKEND_URL}/api/v1/query`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    if (!res.ok) throw new Error("Remote query failed");
    return (await res.json()) as RemoteDataResult<Account>;
  },
};

<RGGrid
  data={[]}
  remoteDataSource={remoteDataSource}
  columns={columns}
  pagination
  sortable
  search={{
    ai: {
      enabled: true,
      requestMode: "plan-only", // send bounded context rows instead of full dataset
      maxContextRows: 80,
      executor: aiExecutor,
    },
  }}
/>;
```

`requestMode: "plan-only"` keeps AI payloads small and relies on remote execution for large datasets.

Remote queries are executed by the standalone backend (`backend-api`) against a synthetic `100k` dataset.

### Remote AI (Phase 2)

When `searchMode` is `ai` and a plan is present, the remote query route also computes an authoritative AI result on the server and returns it in response metadata.

- The server validates and executes the plan deterministically (`validateAIQueryPlan` + `executeAIQueryPlan`).
- The client prefers this server AI result in remote mode.
- A row-cap safeguard (`100000` rows in demo) prevents runaway memory usage for extremely broad queries; metadata marks approximate mode when cap is hit.

---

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
  useAISearchFeaturePlugin,
  useAISearchController,
  validateAIQueryPlan,
  executeAIQueryPlan,
  useRulesPlugin,
  useAuditPlugin,
  useWorkflowPlugin,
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
  SearchConfig,
  AISearchConfig,
  AISearchResult,
  AIQueryPlan,
  RemoteDataRequest,
  RemoteDataResult,
  RemoteDataSource,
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

# ✅ How To Test

## 1) Start the demo app

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Optional backend demo setup:

```bash
cd backend-api
npm install
npm run dev
```

Then open `http://localhost:3000/backend-demo`.

## 2) Verify standard search mode

In **Basic Table**:

1. Keep mode on `Standard`.
2. Search for `Ava`.
3. Confirm only rows containing `Ava` in searchable fields remain.

## 3) Verify AI search mode + model switching

In **Basic Table**:

1. Switch to `AI`.
2. Choose each model at least once (OpenAI, Groq, Gemini, Hugging Face).
3. Run: `Explain this dataset`.
4. Confirm summary/insights render and grid remains interactive.

## 3.1) Verify smart fallback behavior

In **Basic Table**:

1. Run an intentionally ambiguous/complex query, e.g. `group by something unknown and show top metrics`.
2. Confirm the grid still returns deterministic structured output (not an empty/failed response).
3. Confirm AI panel can show fallback diagnostics when deterministic fallback is applied.

## 3.2) Verify remote data source mode (Phase 1)

In **Remote Data Source (Server-Side Pattern)**:

1. Sort by `MRR` and change pages; confirm rows are loaded remotely and pagination reflects remote totals.
2. Use standard search; confirm filtering still works with remote mode.
3. Switch to AI mode and run `top companies by mrr`.
4. Confirm AI uses plan-only context (bounded payload) while table data remains remote-driven.
5. Confirm Network tab shows `POST ${NEXT_PUBLIC_RGGRID_BACKEND_URL}/api/v1/query` on page/sort/filter changes.
6. Confirm `Rows per page` does not offer `All` in remote mode (bounded remote pagination).

## 3.3) Verify authoritative remote AI result (Phase 2)

In **Remote Data Source (Server-Side Pattern)**:

1. Run AI query: `group by country then plan and show sum mrr and seats`.
2. Confirm AI panel shows: `AI result source: server-side authoritative plan execution`.
3. Confirm grouped metrics/presentation are driven by server execution metadata (not only local context rows).
4. Run a broad query (for very large datasets) and confirm approximate mode is explicitly indicated when server row-cap is exceeded.

## 3.4) Run remote perf benchmark (Phase 3)

With `backend-api` running, call:

```bash
curl -X POST http://localhost:8080/api/v1/perf \
  -H "Content-Type: application/json" \
  -d '{"runs":5}'
```

Validate:

1. Response includes scenarios with `p50Ms`, `p95Ms`, `maxMs`, `budgetMsP95`, and `pass`.
2. `pass` should be `true` for the baseline scenarios on your target machine/environment.
3. Use this endpoint as a regression gate before production rollout.

## 4) Verify hierarchical grouping + smart presentation

Run: `group by country then plan and show sum mrr and seats`

Expected:

1. Tree/accordion grouping is applied to table rows.
2. Group levels are nested (`country -> plan -> data rows`).
3. Header/first grouped column reflects grouping context instead of static ID-first rendering.
4. Aggregated metrics appear on grouped rows; leaf data rows remain unchanged.

## 5) Verify ranking/sorting behavior

Run: `top companies by mrr`

Expected:

1. Rows are sorted by `MRR` descending.
2. Highest MRR rows appear first.
3. Insight text is consistent with row ordering.

## 6) Verify clear/reset behavior

After an AI query:

1. Click `Clear AI result`.
2. Confirm AI result panel is removed.
3. Confirm AI query input text is cleared.

## 7) Verify external/plugin-controlled search demo

In **Custom Search Bar (Plugin-Controlled)**:

1. Type query in external search input and confirm filtering updates grid.
2. Click `Clear` and confirm both input and filtering reset.
3. Disable `Enable grid search plugin` and confirm grid no longer filters by query.

## 8) Verify production build

Run sequentially:

```bash
npm run build:lib
npm run build
```

Both commands should pass.

---

# ☕ Support Development

If RGGrid helps your team:

👉 https://buymeacoffee.com/rajugundu
