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

# 🆕 What's New (This Branch)

- Added parser-first `aiPromptPlugin()` that works locally without AI APIs.
- Added strict NLQ action schema with `aggregate` and multi-column `group`.
- Added rule-based parser modules: `parser/promptParser.ts` and `parser/rules.ts`.
- Added dynamic column matching based on runtime grid schema.
- Added optional `AIProvider` fallback interface: `interpret(prompt, schema)`.
- Added prompt bar suggestions and post-execution feedback UI.
- Added aggregate rendering support in grouped rows.
- Added parser utility exports (`parsePrompt`, `validatePromptResult`, rule APIs).
- Consolidated prompt demos into one page (`/ai-prompt-demo`) with a Local NLQ / AI fallback toggle.
- Added `showSearchInput` grid prop so prompt-driven tables can run with a single query bar.
- Added backward-compatible redirects from `/ai-prompt-local` and `/ai-prompt-ai` to `/ai-prompt-demo`.
- Added realistic AI demo dataset with 600 customer rows on `/ai-prompt-demo`.
- Added parser tests in `src/parser/__tests__/promptParser.test.ts`.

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

- Show top customers by revenue
- Customers from Germany
- Sort by highest revenue
- Group revenue by country
- Group by country then customer
- Revenue > 10000
- Orders < 5
- Total revenue by country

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
