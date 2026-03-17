# RGGrid Architecture

RGGrid is designed as an API-first, logic-first grid engine for React + TypeScript.

## Design Principles

1. Advanced features live in logic modules (hooks + plugins).
2. No feature exists as UI-only behavior.
3. Rendering is a thin consumer of computed state.
4. Pipeline execution is deterministic.
5. Plugins are modular and tree-shakeable.
6. Imperative APIs are exposed through plugin registries.
7. Backward compatibility is preserved for legacy plugin shape.

## Data Pipeline

```text
Raw Data
-> CoreRow Model
-> Feature Pipeline (priority order)
-> ViewRow Model
-> UI Render Layer
```

The UI layer should never compute business row transforms directly.

## Core Types

```ts
type CoreRow<T> = {
  id: string | number;
  original: T;
  meta: Record<string, unknown>;
};

type ViewRow<T> = {
  id: string | number;
  original: T;
  depth?: number;
  visible: boolean;
  meta: Record<string, unknown>;
};

type GridApi<T> = {
  getRowId: (row: T, index: number) => string | number;
  getValue: (row: T, columnKey: string) => unknown;
  updateCell: (
    rowId: string | number,
    columnKey: string,
    nextValue: unknown,
    source?: string
  ) => { previousRow: T; nextRow: T } | null;
};

type GridContext<T> = {
  columns: Column<T>[];
  options: RGGridProps<T>;
  api: GridApi<T>;
};
```

## Feature Plugin Contract

```ts
type FeaturePlugin<T> = {
  name: string;
  priority?: number; // lower runs first

  setup?: (ctx: GridContext<T>) => void;

  transformRows?: (rows: CoreRow<T>[], ctx: GridContext<T>) => CoreRow<T>[];

  finalizeRows?: (rows: CoreRow<T>[], ctx: GridContext<T>) => ViewRow<T>[];

  onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;

  onDataChange?: (ctx: DataChangeContext<T>) => void;

  getPublicApi?: () => Record<string, unknown>;
};
```

## `useFeaturePipeline`

`useFeaturePipeline` executes feature logic and returns a render-ready model:

```ts
const { rows, pluginApis } = useFeaturePipeline({
  data,
  columns,
  plugins,
  options,
  api,
});
```

Responsibilities:

1. Build `CoreRow` from raw input data.
2. Sort plugins by priority.
3. Run `setup` once per plugin instance.
4. Run `transformRows` sequentially.
5. Resolve `ViewRow` via `finalizeRows`.
6. Collect plugin public APIs.

Properties:

- deterministic order
- memoized computation
- typed generics end-to-end
- SSR-safe core execution

## Built-in Feature Plugins

Built-in priorities:

```ts
FEATURE_PLUGIN_PRIORITY = {
  tree: 1,
  filtering: 2,
  aiSearch: 2.5,
  sorting: 3,
  rowReorder: 4,
  pagination: 5,
  rules: 6,
  workflow: 7,
  audit: 8,
};
```

Execution order:

1. tree
2. filtering
3. aiSearch
4. sorting
5. rowReorder
6. pagination
7. rules
8. workflow
9. audit

### Tree

- Builds hierarchical structure from flat (`getParentId`) or nested (`childrenKey`) data.
- Flattens visible rows and injects tree metadata (`depth`, `hasChildren`, `expanded`) into `CoreRow.meta`.
- Exposes imperative APIs (`toggleNode`, `expandAll`, `collapseAll`) through plugin registry.

### Filtering

- Applies column + global filters in `transformRows`.
- When tree metadata exists, it preserves ancestor visibility for matching descendants.
- Exposes counts through `getPublicApi`.

### AI Search

- Executes as a standard feature plugin in `transformRows`.
- Applies AI-provided `matchedRowIds` deterministically while preserving tree ancestors.
- Exposes AI state + counts through plugin public API, so existing pagination and plugin registry work without special cases.

### Sorting

- Applies stable sorting in `transformRows`.
- When tree metadata exists, sorts within sibling groups only.
- Runs after filtering.

### Row Reordering

- Tracks custom order and reorders rows in `transformRows`.
- Exposes imperative row-order APIs (`moveRow`, `setRowOrder`, `clearRowOrder`).

### Pagination

- Slices rows in `transformRows`.
- Exposes pagination snapshot metadata.

### Rules

- Computes rule metadata and attaches it in `finalizeRows`.
- Adds semantic cell render attributes in `onCellRender`.

### Workflow

- Attaches workflow metadata in `finalizeRows`.
- Validates and applies transitions through plugin public API + `GridApi.updateCell`.

### Audit

- Records changes in `onDataChange`.
- Exposes `getAuditLogs`, `clearAuditLogs`, and recent logs API.

## UI Layer Contract

The RGGrid component should:

- call `useFeaturePipeline`
- render returned `ViewRow[]`
- apply `onCellRender` decorations
- call `onDataChange` through `GridApi.updateCell`

The RGGrid component should not:

- compute core row transforms
- store feature business state that belongs in plugins
- bypass plugin APIs for feature logic

## Imperative API Registry

`RGGridHandle` is backed by plugin public APIs:

```ts
const logs = gridRef.current?.getAuditLogs?.();
gridRef.current?.clearAuditLogs?.();

const audit = gridRef.current?.getPlugin?.("audit");
const workflow = gridRef.current?.getPlugin?.("workflow");
```

This keeps existing imperative API behavior and enables extensible plugin APIs.

## Legacy Plugin Compatibility

RGGrid accepts both:

- `FeaturePlugin<T>` (new deterministic contract)
- `LegacyGridPlugin<T>` (`hooks` + `api`)

Legacy plugins are adapted internally so existing consumers continue to work.

## Grouping / Virtualization Readiness

The tree model is now first-class and the same pipeline shape applies to future grouping and virtualization plugins.
