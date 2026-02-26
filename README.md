# @rg-grid/rg-grid

**RGGrid** — a production-grade, feature-rich React data grid with sorting, filtering, pagination, column resizing, and drag-and-drop column reordering.

## Features

- **Sorting** — Click any column header to sort ascending/descending
- **Column Filters** — Per-column checkbox filter popovers (funnel icon)
- **Global Search** — Full-text search across all columns
- **Pagination** — Configurable page size, persisted to `localStorage`
- **URL State Sync** — `page` and `pageSize` reflected in query params; browser back/forward works
- **Column Resizing** — Drag the `⁞` handle; double-click to reset
- **Column Reordering** — Drag column headers to reorder; drag outside to hide
- **Loading Skeletons** — Animated placeholder rows during data fetch
- **Fully Typed** — TypeScript generics throughout; ships with `.d.ts` declarations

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

type User = { id: number; name: string; role: string };

const columns: Column<User>[] = [
  { key: "id", label: "ID" },
  { key: "name", label: "Name", sortable: true },
  { key: "role", label: "Role", showFilter: true },
];

const data: User[] = [
  { id: 1, name: "Alice", role: "Admin" },
  { id: 2, name: "Bob", role: "Editor" },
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

## Props API (`RGGridProps`)

| Prop                     | Type                           | Default                 | Description                                     |
| ------------------------ | ------------------------------ | ----------------------- | ----------------------------------------------- |
| `data`                   | `T[]`                          | `[]`                    | Array of row data objects                       |
| `columns`                | `Column<T>[]`                  | `[]`                    | Column definitions (see below)                  |
| `defaultPageSize`        | `number`                       | `10`                    | Initial rows per page                           |
| `sortable`               | `boolean`                      | `true`                  | Enable/disable column sorting                   |
| `resizable`              | `boolean`                      | `true`                  | Enable/disable column resizing                  |
| `pagination`             | `boolean`                      | `true`                  | Show pagination controls                        |
| `loading`                | `boolean`                      | `false`                 | Show skeleton rows                              |
| `searchRightSideElement` | `ReactElement`                 | —                       | Element rendered to the right of the search box |
| `handleRowClicked`       | `(row, index, router) => void` | —                       | Row click callback                              |
| `storageKey`             | `string`                       | `'table_rows_per_page'` | localStorage key for persisted page size        |

### Column definition

```ts
type Column<T> = {
  key: keyof T | string; // dot-notation supported for nested fields
  label: string;
  sortable?: boolean; // default: inherits table-level sortable
  resizable?: boolean; // default: true
  showFilter?: boolean; // shows checkbox filter popover
  width?: number; // fixed pixel width
  minWidth?: number; // default: 80
  maxWidth?: number; // default: 500
  render?: (value: any, row: T) => React.ReactNode;
};
```

## Building from source

```bash
npm run build:lib   # outputs ESM, CJS, .d.ts, and dist/styles.css
npm run dev         # start the Next.js demo at http://localhost:3000
```

## Publishing (when ready)

1. Bump the version in `package.json`
2. Run `npm run build:lib`
3. Run `npm publish`

## Legacy / backward compatibility

Both imports are fully supported and refer to the same component:

```ts
import { RGGrid } from "@rg-grid/rg-grid"; // ✅ preferred
import { AdvancedTable } from "@rg-grid/rg-grid"; // ✅ legacy alias — kept for existing consumers
```

Types are similarly aliased:

```ts
import type { RGGridProps } from "@rg-grid/rg-grid"; // ✅ preferred
import type { AdvancedTableProps } from "@rg-grid/rg-grid"; // ✅ legacy alias
```

## Notes

- The `localStorage` warning during `next build` is expected: Next.js pre-renders pages on the server where `localStorage` is unavailable. The component handles this gracefully with a `try/catch` fallback.
- The component uses the native History API (`window.history.replaceState`) for URL state sync — no framework-specific router required.
