import type React from "react";
import type { AdvancedTableProps, Column } from "../components/advancedTable";
import type {
  AIAggregateAction,
  AIFilterAction,
  AIGroupAction,
  AILimitAction,
  AISortAction,
} from "../types/nlq";

export type CoreRow<T> = {
  id: string | number;
  original: T;
  meta: Record<string, unknown>;
};

export type ViewRow<T> = {
  id: string | number;
  original: T;
  depth?: number;
  visible: boolean;
  meta: Record<string, unknown>;
};

export type GridApi<T> = {
  getRowId: (row: T, index: number) => string | number;
  getValue: (row: T, columnKey: string) => unknown;
  getPromptMode?: () => "regular" | "prompt";
  setPromptMode?: (mode: "regular" | "prompt") => void;
  updateCell: (
    rowId: string | number,
    columnKey: string,
    nextValue: unknown,
    source?: string,
  ) => { previousRow: T; nextRow: T } | null;
  resetPromptActions?: () => void;
  setFilter?: (filter: AIFilterAction) => void;
  setSort?: (sort: AISortAction) => void;
  setGroup?: (group: AIGroupAction) => void;
  setLimit?: (limit: AILimitAction) => void;
  setAggregate?: (aggregate: AIAggregateAction) => void;
};

export type GridContext<T> = {
  columns: Column<T>[];
  options: AdvancedTableProps<T>;
  api: GridApi<T>;
};

export type CellRenderContext<T> = {
  row: T;
  rowId: string;
  rowMeta: Record<string, unknown>;
  column: Column<T>;
  columnKey: string;
  value: unknown;
  rawValue: unknown;
  isEditable: boolean;
  isEditing: boolean;
  theme: "light" | "dark";
  updateCell: (
    rowId: string,
    columnKey: string,
    nextValue: unknown,
    source?: string,
  ) => { previousRow: T; nextRow: T } | null;
  getValue: (row: T, columnKey: string) => unknown;
};

export type CellRenderResult = {
  className?: string;
  dataAttrs?: Record<string, string | undefined>;
  onMouseEnter?: React.MouseEventHandler<HTMLTableCellElement>;
  onMouseLeave?: React.MouseEventHandler<HTMLTableCellElement>;
  onClick?: React.MouseEventHandler<HTMLTableCellElement>;
  onDoubleClick?: React.MouseEventHandler<HTMLTableCellElement>;
  render?: (defaultRender: () => React.ReactNode) => React.ReactNode;
  blockEdit?: boolean;
};

export type DataChangeContext<T> = {
  rowId: string;
  columnKey: string;
  oldValue: unknown;
  newValue: unknown;
  row: T;
  previousRow: T;
  source?: string;
};

export type FeaturePlugin<T> = {
  name: string;
  priority?: number;
  setup?: (ctx: GridContext<T>) => void;
  transformRows?: (rows: CoreRow<T>[], ctx: GridContext<T>) => CoreRow<T>[];
  finalizeRows?: (rows: CoreRow<T>[], ctx: GridContext<T>) => ViewRow<T>[];
  renderAbove?: (ctx?: GridContext<T>) => React.ReactNode;
  onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
  onDataChange?: (ctx: DataChangeContext<T>) => void;
  getPublicApi?: () => Record<string, unknown>;
};

// Backward-compatible legacy plugin contract.
export type GridPluginHooks<T> = {
  onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
  onDataChange?: (ctx: DataChangeContext<T>) => void;
  renderAbove?: () => React.ReactNode;
  renderOverlay?: () => React.ReactNode;
  renderBelow?: () => React.ReactNode;
};

export type LegacyGridPlugin<T> = {
  name: string;
  hooks?: GridPluginHooks<T>;
  api?: Record<string, unknown>;
};

export type GridPlugin<T> = FeaturePlugin<T> | LegacyGridPlugin<T>;
