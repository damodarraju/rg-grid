# @rg-grid/rg-grid

RGGrid is a production-grade React + TypeScript data grid for internal tools and business applications.

It ships with an API-first, logic-first architecture: feature behavior runs through deterministic plugins, while the UI stays a thin render layer.

## Homepage

- Live demo: [https://rg-grid.vercel.app/](https://rg-grid.vercel.app/)

## Quick Start

### Install

```bash
npm install @rg-grid/rg-grid
npm install react react-dom
```

### Import styles

```ts
import "@rg-grid/rg-grid/styles.css";
```

Tailwind is not required in consumer apps.

### Basic usage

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

## Feature Highlights

- Sorting
- Column + global filtering
- Pagination
- Column resizing + column reordering
- Row reordering
- URL state sync (`page`, `pageSize`)
- Rules engine (sync + async)
- Audit trail
- Workflow states + transitions
- Plugin system
- Tree / hierarchical rows (accordion)
- Light/Dark themes + token-based design system
- SSR-safe behavior

## Architecture

Full architecture guide: [docs/architecture.md](./docs/architecture.md)

Includes:

- deterministic data pipeline (`Raw -> CoreRow -> Plugins -> ViewRow -> Render`)
- `FeaturePlugin<T>` contract
- `useFeaturePipeline` behavior
- built-in plugin execution order and priorities
- imperative plugin API registry
- legacy plugin compatibility
- tree plugin behavior + metadata contract

## Common Usage

### Rules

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

### Audit + Imperative API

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

### Custom Cell Render (Derived Status)

```tsx
type Appointment = {
  id: number;
  name: string;
  date: string;
  isCompleted: boolean;
};

const columns: Column<Appointment>[] = [
  { key: "name", label: "Patient Name" },
  { key: "date", label: "Date" },
  {
    key: "isCompleted",
    label: "Status",
    render: (_value, row) => (row.isCompleted ? "Completed" : "Pending"),
  },
];
```

If you want editable workflow transitions, point `workflow.column` to a real state field in the grid data (for example `status`), then map it back to your boolean model in `onStateChange`.

```tsx
type AppointmentRow = Appointment & {
  status: "Pending" | "Completed";
};

const gridData: AppointmentRow[] = appointments.map((item) => ({
  ...item,
  status: item.isCompleted ? "Completed" : "Pending",
}));

const workflow = {
  column: "status",
  states: ["Pending", "Completed"],
  transitions: {
    Pending: ["Completed"],
  },
};

<RGGrid
  data={gridData}
  columns={[
    { key: "name", label: "Patient Name" },
    { key: "date", label: "Date" },
    { key: "status", label: "Status" },
  ]}
  workflow={workflow}
  onStateChange={(row, newState) => {
    setAppointments((prev) =>
      prev.map((item) =>
        item.id === row.id
          ? { ...item, isCompleted: newState === "Completed" }
          : item,
      ),
    );
  }}
/>;
```

### Workflow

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

### Tree: Flat Employee Hierarchy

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

### Tree: Nested Album -> Tracks

```tsx
type Track = {
  id: string;
  title: string;
  duration: string;
};

type Album = {
  id: string;
  title: string;
  artist: string;
  tracks: Track[];
};

<RGGrid
  data={albums}
  columns={columns}
  tree={{
    childrenKey: "tracks",
    getId: (row) => row.id,
    defaultExpanded: true,
    indentSize: 16,
  }}
/>;
```

## Theming

- Force per-instance theme with `theme="light"` or `theme="dark"`.
- Or use wrapper classes `.rg-theme-light` / `.rg-theme-dark`.
- Disable built-in switch with `showThemeSwitch={false}` if theme is controlled externally.

```tsx
<div className="rg-theme-dark">
  <RGGrid data={data} columns={columns} showThemeSwitch={false} />
</div>
```

## Main Exports

```ts
import { RGGrid, AdvancedTable, DarkLightModeSwitch } from "@rg-grid/rg-grid";

import {
  useFeaturePipeline,
  useTreeModel,
  useTreeFeaturePlugin,
  useTreePlugin,
  useFilteringFeaturePlugin,
  useSortingFeaturePlugin,
  useRowReorderFeaturePlugin,
  usePaginationFeaturePlugin,
  useRulesPlugin,
  useAuditPlugin,
  useWorkflowPlugin,
} from "@rg-grid/rg-grid";

import type {
  RGGridProps,
  AdvancedTableProps,
  RGGridHandle,
  Column,
  FeaturePlugin,
  GridPlugin,
  TreeConfig,
  TreeMeta,
  TreeNode,
  TreePluginApi,
  CoreRow,
  ViewRow,
  GridContext,
  GridApi,
  Rule,
  AuditLog,
  WorkflowConfig,
} from "@rg-grid/rg-grid";
```

## Notes

- URL sync uses `window.history.replaceState` and stays framework-agnostic.
- SSR safeguards are in place for browser-only APIs (`window`, `localStorage`).

## Support

- Fuel development: [Buy me a coffee](https://buymeacoffee.com/rajugundu)
