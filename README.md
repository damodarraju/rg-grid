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
- AI prompt plugin (natural language → typed grid actions)
- Rules engine (sync + async)
- Audit trail
- Workflow states + transitions
- Tree / hierarchical rows (accordion)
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

Use natural language prompts to apply structured grid actions (filter, sort, group, limit) through the plugin API.
If AI returns multiple `group` actions, RGGrid renders nested hierarchy in that order.

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid, aiPromptPlugin, createAIProviderFromEnv } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Customer = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  orders: number;
};

const columns: Column<Customer>[] = [
  { key: "customer", label: "Customer", sortable: true, showFilter: true },
  { key: "country", label: "Country", sortable: true, showFilter: true },
  { key: "revenue", label: "Revenue", sortable: true, align: "right" },
  { key: "orders", label: "Orders", sortable: true, align: "right" },
];

const data: Customer[] = [
  { id: 1, customer: "Northwind", country: "Germany", revenue: 24000, orders: 31 },
  { id: 2, customer: "Nimbus", country: "USA", revenue: 11800, orders: 14 },
  { id: 3, customer: "Acme", country: "Germany", revenue: 8600, orders: 9 },
];

<RGGrid
  data={data}
  columns={columns}
  sortable
  pagination
  plugins={[
    aiPromptPlugin({
      provider: createAIProviderFromEnv(),
    }),
  ]}
/>;
```

### Environment setup

```bash
# Copy .env.example to .env and set values
# cp .env.example .env

# Choose one provider: openai | groq | gemini | huggingface
AI_PROVIDER=openai
# For browser-side usage (like the demo page), use NEXT_PUBLIC_AI_PROVIDER.
NEXT_PUBLIC_AI_PROVIDER=openai

# Keys (set the one that matches your provider)
OPENAI_API_KEY=...
GROQ_API_KEY=...
GEMINI_API_KEY=...
HUGGINGFACE_API_KEY=...

# Browser-side variants (required if provider calls happen in the browser)
NEXT_PUBLIC_OPENAI_API_KEY=...
NEXT_PUBLIC_GROQ_API_KEY=...
NEXT_PUBLIC_GEMINI_API_KEY=...
NEXT_PUBLIC_HUGGINGFACE_API_KEY=...
```

For client-rendered pages, use `NEXT_PUBLIC_*` variables; server-only keys are not available in the browser.
The demo page `/ai-prompt-demo` sends AI requests through a server API route, so server keys (`OPENAI_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `HUGGINGFACE_API_KEY`) work directly.

### Prompt examples

- Show top customers by revenue
- Customers from Germany with revenue > 10000
- Sort by revenue descending
- Group revenue by country
- Group by country then customer

### AI action response format

```json
{
  "actions": [
    { "type": "group", "column": "country" },
    { "type": "group", "column": "customer" }
  ]
}
```

If AI returns invalid JSON or unsupported actions, RGGrid shows an error and does not apply state changes.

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
  GridAction,
  AIResponse,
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
That page includes a provider dropdown so users can switch OpenAI/Groq/Gemini/Hugging Face before running prompts.
It also shows env diagnostics plus raw AI payload and parsed actions for each prompt.

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid, aiPromptPlugin, createAIProviderFromEnv } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Customer = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  orders: number;
};

const customerColumns: Column<Customer>[] = [
  { key: "customer", label: "Customer", sortable: true, showFilter: true },
  { key: "country", label: "Country", sortable: true, showFilter: true },
  { key: "revenue", label: "Revenue", sortable: true, align: "right" },
  { key: "orders", label: "Orders", sortable: true, align: "right" },
];

const customerData: Customer[] = [
  { id: 1, customer: "Northwind", country: "Germany", revenue: 24000, orders: 31 },
  { id: 2, customer: "Nimbus", country: "USA", revenue: 11800, orders: 14 },
  { id: 3, customer: "Acme", country: "Germany", revenue: 8600, orders: 9 },
  { id: 4, customer: "Vertex", country: "France", revenue: 15400, orders: 22 },
  { id: 5, customer: "Globex", country: "USA", revenue: 29800, orders: 41 },
  { id: 6, customer: "Initech", country: "India", revenue: 13200, orders: 16 },
];

export default function AIPromptTablePage() {
  return (
    <RGGrid
      data={customerData}
      columns={customerColumns}
      defaultPageSize={10}
      sortable
      pagination
      rowReorderable
      showRowDragHandle
      getRowId={(row) => row.id}
      plugins={[
        aiPromptPlugin({
          provider: createAIProviderFromEnv(),
        }),
      ]}
    />
  );
}
```
