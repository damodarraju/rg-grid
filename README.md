# @rg-grid/rg-grid

**RGGrid** — a production-grade, feature-rich React data grid with sorting, filtering, pagination, column resizing, drag-and-drop column reordering, and a fully token-based enterprise design system with built-in light and dark theme support.

## Homepage

- Live demo: [https://rg-grid.vercel.app/](https://rg-grid.vercel.app/)

## Features

- **Sorting** — Click any column header to sort ascending/descending
- **Column Filters** — Per-column checkbox filter popovers (funnel icon)
- **Global Search** — Full-text search across all columns
- **Pagination** — Configurable page size, persisted to `localStorage`
- **URL State Sync** — `page` and `pageSize` reflected in query params; browser back/forward works
- **Column Resizing** — Drag the `⁞` handle; double-click to reset
- **Column Reordering** — Drag column headers to reorder; drag outside to hide
- **Row Reordering** — Drag the handle column to reorder rows (sorting must be cleared)
- **Loading Skeletons** — Animated placeholder rows during data fetch
- **Sticky Header & Footer** — Header and pagination stay pinned while the body scrolls
- **Audit Trail** — Track editable cell changes with timestamps and user context
- **Workflow States** — Define allowed status transitions and optionally change state inline
- **Plugin System** — Extend the grid with composable feature plugins (rules, audit, workflow)
- **Fully Typed** — TypeScript generics throughout; ships with `.d.ts` declarations
- **Token-based Design System** — 60+ semantic CSS variables; fully customizable without touching component code
- **Light & Dark Themes** — Opt-in via `.rg-theme-light` / `.rg-theme-dark` — zero media-query coupling
- **`DarkLightModeSwitch`** — Standalone exportable toggle component; use it anywhere in your app, independently of the table
- **Status Badge Pills** — Built-in semantic variants: `success`, `warning`, `danger`, `info`, `neutral`
- **Zero global CSS leakage** — Every selector is scoped under `.rg-grid`

## Installation

```bash
npm install @rg-grid/rg-grid
```

### Peer dependencies

```bash
npm install react react-dom
```

### Styles

**Tailwind is NOT required.** Import the pre-compiled CSS once at the top of your app:

```ts
import "@rg-grid/rg-grid/styles.css";
```

Works in CRA, Vite, Next.js, and any plain React app. No Tailwind configuration needed.

## Usage

```tsx
import "@rg-grid/rg-grid/styles.css";
import { RGGrid } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Account = {
  id: number;
  company: string;
  domain: string;
  owner: string;
  plan: "Starter" | "Pro" | "Enterprise";
  seats: number;
  mrr: number;
  renewal: string;
  status: "Healthy" | "At Risk" | "Churned";
};

const columns: Column<Account>[] = [
  { key: "id", label: "ID", sortable: true, width: 70, align: "center" },
  { key: "company", label: "Company", sortable: true },
  { key: "domain", label: "Domain", sortable: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "plan", label: "Plan", sortable: true, showFilter: true },
  { key: "seats", label: "Seats", sortable: true, align: "right" },
  { key: "mrr", label: "MRR", sortable: true, align: "right" },
  { key: "renewal", label: "Renewal", sortable: true },
  { key: "status", label: "Status", sortable: true, showFilter: true },
];

const data: Account[] = [
  {
    id: 1001,
    company: "Northwind Logistics",
    domain: "northwind.io",
    owner: "Ava Patel",
    plan: "Enterprise",
    seats: 240,
    mrr: 12400,
    renewal: "2026-04-12",
    status: "Healthy",
  },
  {
    id: 1002,
    company: "Nimbus Health",
    domain: "nimbushealth.com",
    owner: "Noah Kim",
    plan: "Pro",
    seats: 85,
    mrr: 5200,
    renewal: "2026-03-12",
    status: "At Risk",
  },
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
    />
  );
}
```

## Row Reordering

Rows can be reordered by dragging the handle column. Reordering is disabled while a sort is active (click a sorted header to clear the sort). For best stability, provide a unique row id.

```tsx
<RGGrid
  data={data}
  columns={columns}
  rowReorderable
  showRowDragHandle
  getRowId={(row) => row.id}
/>
```

## Rules Engine

Add conditional rule checks per column. When a rule matches, the cell gets a colored border and shows the rule message in a themed tooltip on hover.

```tsx
import type { Rule } from "@rg-grid/rg-grid";

const rules: Rule<Account>[] = [
  {
    column: "domain",
    condition: (value) => !String(value || "").includes("."),
    action: "error",
    message: "Invalid domain",
  },
  {
    column: "status",
    condition: (value) => value === "At Risk",
    action: "warn",
    message: "Account is at risk",
  },
];

<RGGrid data={data} columns={columns} rules={rules} />;
```

> Tip: memoize `rules` with `useMemo` to avoid unnecessary recomputation.

### Async rules

Rules can be async — return a `Promise<boolean>` from `condition`. A context object is provided with an abort `signal` and a `cache` map for sharing across rules.

```tsx
const rules: Rule<User>[] = [
  {
    column: "domain",
    condition: async (value, _row, ctx) => {
      const domain = String(value || \"\").toLowerCase();
      const cached = ctx.cache.get(domain);
      if (cached !== undefined) return cached;

      const res = await fetch(`/api/watchlist?domain=${domain}`, {
        signal: ctx.signal,
      });
      const json = await res.json();
      ctx.cache.set(domain, json.flagged);
      return json.flagged;
    },
    action: \"error\",
    message: \"Domain is on the watchlist\",
  },
];
```

If you need to build custom UI or analytics on top of rule results, use the hook directly:

```tsx
import { useGridRules } from "@rg-grid/rg-grid";

const { getCellMeta } = useGridRules(data, rules, {
  getRowId: (row) => row.id,
});

const meta = getCellMeta("row-1", "email");
```

## Plugin System

RGGrid composes advanced features as plugins. You can attach your own plugins via `plugins`, while built-in capabilities (rules, audit, workflow) are implemented the same way.

```ts
type GridPlugin<T> = {
  name: string;
  hooks?: {
    onCellRender?: (ctx) => CellRenderResult | void;
    onDataChange?: (ctx) => void;
  };
};
```

### Example plugin: highlight negative MRR

```tsx
import type { GridPlugin } from "@rg-grid/rg-grid";

const negativeMrrPlugin: GridPlugin<Account> = {
  name: "negative-mrr",
  hooks: {
    onCellRender: (ctx) => {
      if (ctx.columnKey !== "mrr") return;
      if (Number(ctx.value) < 0) {
        return { className: "rg-rule-cell rg-rule-error" };
      }
    },
  },
};

<RGGrid data={data} columns={columns} plugins={[negativeMrrPlugin]} />;
```

Built-in plugin helpers are exported if you want explicit plugin control:

```tsx
import {
  useRulesPlugin,
  useAuditPlugin,
  useWorkflowPlugin,
} from "@rg-grid/rg-grid";
```

## Audit Trail

Track editable cell changes with an audit log. Enable auditing with `audit.enabled` and optionally provide `getUser`. You can access logs via `getAuditLogs()` or stream them using `onAuditLog`.

```tsx
import { RGGrid } from "@rg-grid/rg-grid";
import type { RGGridHandle } from "@rg-grid/rg-grid";

const gridRef = useRef<RGGridHandle>(null);

<RGGrid
  ref={gridRef}
  data={data}
  columns={columns}
  audit={{ enabled: true, getUser: () => "ops@rggrid.com" }}
  onAuditLog={(log) => console.log("Audit log", log)}
  showRecentEdits
/>;

const logs = gridRef.current?.getAuditLogs() ?? [];
gridRef.current?.clearAuditLogs();

// Or via the plugin API:
const auditApi = gridRef.current?.getPlugin?.("audit");
const pluginLogs = auditApi?.getAuditLogs?.() ?? [];
```

To make cells editable, set `editable: true` on a column.
Inline edits are triggered on double-click and saved on blur or Enter.

## Workflow States

Define a workflow for a status column and allow only valid transitions. The workflow column renders with built-in status pills; click or double-click the pill to open a popover of valid next states.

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
  onStateChange={(row, newState) =>
    console.log("State changed:", row, newState)
  }
/>;
```

> Optional: set `workflow.allowTransitions = false` to render the workflow state without the popover.

## Scrollable Body

The table body scrolls within a capped-height container while the header stays sticky. Pagination remains visible below the scrollable body. By default it uses `min(720px, calc(100svh - 220px))` to keep the grid body scrollable on smaller screens. Control the max height via `maxBodyHeight`.

```tsx
<RGGrid data={data} columns={columns} maxBodyHeight={520} />
<RGGrid data={data} columns={columns} maxBodyHeight="60vh" />
```

## Theming

RGGrid ships with an explicit opt-in theme system. Add the class alongside `rg-grid` on the wrapper element that your app controls, or on any ancestor:

```tsx
// Light theme (explicit — mirrors the default)
<div className="rg-theme-light">
  <RGGrid ... />
</div>

// Dark theme
<div className="rg-theme-dark">
  <RGGrid ... />
</div>
```

Themes work by **overriding scoped CSS variables** — no media queries, no global overrides. You can switch themes at runtime by toggling the class.

### Theme via prop

You can force the theme per-instance with the `theme` prop:

```tsx
<RGGrid ... theme="light" />
<RGGrid ... theme="dark" />
```

When `theme` is provided, RGGrid will ignore wrapper classes and internal toggle state.

By default, each table's built-in toolbar switch is **instance-scoped**: toggling one `RGGrid` does not change other table instances.

### Disabling the built-in toggle

Pass `showThemeSwitch={false}` when you want to control the theme externally. This prop does two things:

1. **Hides the pill toggle** inside the table toolbar.
2. **Stops applying instance theme classes** — the wrapper class (or global `html.dark`) becomes the source of truth.

```tsx
// Always light — ignores any previously saved localStorage value
<div className="rg-theme-light">
  <RGGrid data={data} columns={columns} showThemeSwitch={false} />
</div>

// Always dark
<div className="rg-theme-dark">
  <RGGrid data={data} columns={columns} showThemeSwitch={false} />
</div>
```

> **Why the wrapper class is respected:** When `showThemeSwitch={false}`, the component renders as `<div class="rg-grid">` (no `rg-theme-*` on itself), so the ancestor's `.rg-theme-light .rg-grid` or `.rg-theme-dark .rg-grid` CSS rule applies without conflict.

You can switch the theme at runtime simply by toggling the class on the wrapper element via JavaScript or React state — no prop change needed on `RGGrid` itself.

#### Pairing with `DarkLightModeSwitch` in a header

Use the standalone component anywhere in your layout alongside `showThemeSwitch={false}`:

```tsx
import { DarkLightModeSwitch, RGGrid } from "@rg-grid/rg-grid";

export default function Page() {
  return (
    <>
      <header>
        <DarkLightModeSwitch /> {/* manages html.dark and localStorage */}
      </header>
      {/* html.dark is set by DarkLightModeSwitch, which the grid reads via CSS */}
      <RGGrid data={data} columns={columns} showThemeSwitch={false} />
    </>
  );
}
```

## Design Tokens

Every visual property is driven by a CSS custom property scoped under `.rg-grid`. Override any token on the `.rg-grid` wrapper (or an ancestor that contains it) to customise without forking the component.

```css
/* Example: brand colours and tighter row density */
.rg-grid {
  --rg-icon-active: #6366f1; /* indigo accent */
  --rg-focus-border: #818cf8;
  --rg-focus-ring: rgba(99, 102, 241, 0.18);
  --rg-cell-padding-y: 10px; /* tighter rows */
  --rg-bg-row-hover: #f0f0ff;
}
```

### Token reference

#### Surface & Background

| Token                    | Default (light) | Description                       |
| ------------------------ | --------------- | --------------------------------- |
| `--rg-bg-canvas`         | `#ffffff`       | Outermost container background    |
| `--rg-bg-surface`        | `#ffffff`       | Table and popover surface         |
| `--rg-bg-surface-subtle` | `#f7f8fa`       | Header row and toolbar background |
| `--rg-bg-row-alt`        | `#fafbfc`       | Zebra stripe (even rows)          |
| `--rg-bg-row-hover`      | `#f1f4f8`       | Row hover background              |
| `--rg-bg-input`          | `#f7f8fa`       | Search input background           |
| `--rg-bg-toolbar`        | `#f7f8fa`       | Pagination bar background         |
| `--rg-bg-chip`           | `#edf2f3`       | Active filter chip background     |
| `--rg-bg-control`        | `#ffffff`       | Pagination button background      |
| `--rg-bg-selected`       | `#e6f0f2`       | Drag-over column / selected state |

#### Typography

| Token                     | Default  | Description                               |
| ------------------------- | -------- | ----------------------------------------- |
| `--rg-font-size-header`   | `12px`   | Column header label size                  |
| `--rg-font-size-body`     | `13.5px` | Cell body text size                       |
| `--rg-font-size-caption`  | `11.5px` | Chips, badge pills, popover titles        |
| `--rg-font-size-meta`     | `11px`   | Pagination counts and labels              |
| `--rg-font-weight-header` | `500`    | Column header weight                      |
| `--rg-font-weight-body`   | `400`    | Cell text weight                          |
| `--rg-cell-padding-x`     | `16px`   | Cell horizontal padding                   |
| `--rg-cell-padding-y`     | `15px`   | Cell vertical padding (~52 px row height) |

#### Text Colors

| Token                   | Default   | Description                       |
| ----------------------- | --------- | --------------------------------- |
| `--rg-text-primary`     | `#18202c` | Primary body text                 |
| `--rg-text-secondary`   | `#364050` | Default cell text                 |
| `--rg-text-muted`       | `#6b7a8d` | Column headers, pagination counts |
| `--rg-text-subtle`      | `#95a0ad` | Placeholder, de-emphasised text   |
| `--rg-text-placeholder` | `#aab3bc` | Input placeholder                 |

#### Borders & Shadows

| Token                  | Default      | Description              |
| ---------------------- | ------------ | ------------------------ |
| `--rg-border-card`     | `#e0e5eb`    | Outer table card border  |
| `--rg-border-subtle`   | `#e8ecf0`    | Header bottom line       |
| `--rg-border-strong`   | `#d8dfe8`    | Input and button borders |
| `--rg-border-divider`  | `#eef1f6`    | Row divider lines        |
| `--rg-shadow-card`     | soft 2-layer | Table card outer shadow  |
| `--rg-shadow-dropdown` | elevated     | Dropdowns and popovers   |

#### Accent & State

| Token               | Default                 | Description                              |
| ------------------- | ----------------------- | ---------------------------------------- |
| `--rg-icon-active`  | `#4a6f74`               | Active sort/filter icon, checkbox accent |
| `--rg-icon-muted`   | `#a2abbb`               | Inactive icon colour                     |
| `--rg-focus-border` | `#8aabb0`               | Input focus border                       |
| `--rg-focus-ring`   | `rgba(79,130,135,0.14)` | Input focus ring shadow colour           |

#### Status Tokens

Each status variant exposes three tokens:

```
--rg-status-{variant}-bg
--rg-status-{variant}-border
--rg-status-{variant}-text
```

Variants: `success` · `warning` · `danger` · `info` · `neutral`

## Status Badge Pills

Apply semantic pill styling to any element inside the grid using a `data-status` attribute or a utility class:

```tsx
// data-status attribute (recommended)
<span data-status="success">Active</span>
<span data-status="warning">Pending</span>
<span data-status="danger">Overdue</span>
<span data-status="info">Draft</span>
<span data-status="neutral">Archived</span>

// Class-based (also supported)
<span className="rg-status success">Active</span>
```

Use these inside a `render` function on any column:

```tsx
const columns: Column<Order>[] = [
  {
    key: "status",
    label: "Status",
    render: (value) => <span data-status={value.toLowerCase()}>{value}</span>,
  },
];
```

## Standalone Components

### `DarkLightModeSwitch`

A pill-style light/dark mode toggle that can be used **anywhere in your app**, completely independently of `RGGrid`. It reads and writes the theme preference to `localStorage`, and toggles the `html.dark` class — keeping it in sync with any Tailwind `darkMode: 'class'` setup as well as the grid's built-in theme system.

```tsx
import "@rg-grid/rg-grid/styles.css";
import { DarkLightModeSwitch } from "@rg-grid/rg-grid";

export default function Header() {
  return (
    <header>
      <span>My App</span>
      <DarkLightModeSwitch />
    </header>
  );
}
```

#### `DarkLightModeSwitchProps`

| Prop                    | Type                                 | Default      | Description                                                            |
| ----------------------- | ------------------------------------ | ------------ | ---------------------------------------------------------------------- |
| `storageKey`            | `string`                             | `'rg-theme'` | `localStorage` key used to persist the theme choice                    |
| `onChange`              | `(theme: 'light' \| 'dark') => void` | —            | Called after the theme changes with the new value                      |
| `theme`                 | `'light' \| 'dark'`                  | —            | Controlled theme value (parent-managed)                                |
| `defaultTheme`          | `'light' \| 'dark'`                  | system/light | Initial fallback when no persisted value exists                        |
| `persist`               | `boolean`                            | `true`       | Set `false` to keep the toggle local-only (no `localStorage` writes)   |
| `syncWithDocumentClass` | `boolean`                            | `true`       | Set `false` to avoid toggling `html.dark` (keeps theme scoped/local)   |

> **SSR / Next.js safe** — `localStorage` and `window` access is guarded, so the component hydrates without mismatch errors.

---

## Props API (`RGGridProps`)

| Prop                     | Type                                                                                                      | Default                 | Description                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `data`                   | `T[]`                                                                                                     | `[]`                    | Array of row data objects                                                                           |
| `columns`                | `Column<T>[]`                                                                                             | `[]`                    | Column definitions (see below)                                                                      |
| `theme`                  | `'light' \| 'dark'`                                                                                       | —                       | Force the grid theme via prop (overrides wrapper-based theming)                                     |
| `audit`                  | `{ enabled: boolean; getUser?: () => string }`                                                            | —                       | Enable audit trail logging and provide user context                                                 |
| `onAuditLog`             | `(log: AuditLog) => void`                                                                                 | —                       | Called whenever an audit log is recorded                                                            |
| `onAuditLogsChange`      | `(logs: AuditLog[]) => void`                                                                              | —                       | Called whenever the audit log list changes                                                          |
| `editable`               | `boolean`                                                                                                 | `false`                 | Enable inline editing for columns without `editable` set                                            |
| `showRecentEdits`        | `boolean`                                                                                                 | `false`                 | Show a small recent-edits panel below the grid when audit is enabled                                |
| `defaultPageSize`        | `number`                                                                                                  | `10`                    | Initial rows per page                                                                               |
| `sortable`               | `boolean`                                                                                                 | `true`                  | Enable/disable column sorting                                                                       |
| `resizable`              | `boolean`                                                                                                 | `true`                  | Enable/disable column resizing                                                                      |
| `pagination`             | `boolean`                                                                                                 | `true`                  | Show pagination controls                                                                            |
| `loading`                | `boolean`                                                                                                 | `false`                 | Show skeleton rows                                                                                  |
| `searchRightSideElement` | `ReactElement`                                                                                            | —                       | Element rendered to the right of the search box                                                     |
| `handleRowClicked`       | `(row, index, router) => void`                                                                            | —                       | Row click callback                                                                                  |
| `storageKey`             | `string`                                                                                                  | `'table_rows_per_page'` | localStorage key for persisted page size                                                            |
| `showThemeSwitch`        | `boolean`                                                                                                 | `true`                  | `false` hides the built-in toggle and lets wrapper/global theme sources govern the grid              |
| `rules`                  | `Rule<T>[]`                                                                                               | —                       | Conditional cell rules with visual indicators and tooltips                                          |
| `workflow`               | `{ column: string; states: string[]; transitions: Record<string, string[]>; allowTransitions?: boolean }` | —                       | Workflow state config for a status column                                                           |
| `onStateChange`          | `(row: T, newState: string) => void`                                                                      | —                       | Called after a workflow state transition is applied                                                 |
| `plugins`                | `GridPlugin<T>[]`                                                                                         | —                       | Additional plugins to extend RGGrid                                                                 |

### Column definition

```ts
type Column<T> = {
  key: keyof T | string; // dot-notation supported for nested fields
  label: string;
  sortable?: boolean; // default: inherits table-level sortable
  resizable?: boolean; // default: true
  editable?: boolean; // enable inline editing for this column
  showFilter?: boolean; // shows checkbox filter popover
  width?: number; // fixed pixel width
  minWidth?: number; // default: 80
  maxWidth?: number; // default: 500
  align?: "left" | "center" | "right"; // cell text alignment; default: "left"
  render?: (value: any, row: T) => React.ReactNode;
};
```

## Exports

### Components

```ts
import { RGGrid } from "@rg-grid/rg-grid"; // ✅ preferred table alias
import { AdvancedTable } from "@rg-grid/rg-grid"; // ✅ legacy alias — kept for existing consumers
import { DarkLightModeSwitch } from "@rg-grid/rg-grid"; // ✅ standalone theme toggle
import { useAuditTrail } from "@rg-grid/rg-grid"; // ✅ audit hook
import { useWorkflow } from "@rg-grid/rg-grid"; // ✅ workflow hook
import { useRulesPlugin } from "@rg-grid/rg-grid";
import { useAuditPlugin } from "@rg-grid/rg-grid";
import { useWorkflowPlugin } from "@rg-grid/rg-grid";
```

### Types

```ts
import type { RGGridProps } from "@rg-grid/rg-grid"; // ✅ preferred
import type { AdvancedTableProps } from "@rg-grid/rg-grid"; // ✅ legacy alias
import type { Column } from "@rg-grid/rg-grid";
import type { DarkLightModeSwitchProps } from "@rg-grid/rg-grid";
import type {
  Rule,
  RuleAction,
  RuleCondition,
  RuleContext,
} from "@rg-grid/rg-grid";
import type {
  AuditLog,
  AuditConfig,
  AuditTrailApi,
  RGGridHandle,
} from "@rg-grid/rg-grid";
import type { WorkflowConfig, WorkflowApi } from "@rg-grid/rg-grid";
import type {
  GridPlugin,
  GridPluginHooks,
  CellRenderContext,
  CellRenderResult,
  DataChangeContext,
} from "@rg-grid/rg-grid";
```

## Support

Love RGGrid? Help keep the roadmap moving and the bugs squashed.

- Fuel the build: [Buy me a coffee](https://buymeacoffee.com/rajugundu)

## Notes

- The `localStorage` warning during `next build` is expected: Next.js pre-renders pages on the server where `localStorage` is unavailable. The component handles this gracefully with a `try/catch` fallback.
- The component uses the native History API (`window.history.replaceState`) for URL state sync — no framework-specific router required.
