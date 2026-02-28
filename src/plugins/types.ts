import type React from "react";
import type { Column } from "../components/advancedTable";

export type CellRenderContext<T> = {
  row: T;
  rowId: string;
  column: Column<T>;
  columnKey: string;
  value: any;
  rawValue: any;
  isEditable: boolean;
  isEditing: boolean;
  theme: "light" | "dark";
  updateCell: (
    rowId: string,
    columnKey: string,
    nextValue: any,
    source?: string,
  ) => { previousRow: T; nextRow: T } | null;
  getValue: (row: T, columnKey: string) => any;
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
  oldValue: any;
  newValue: any;
  row: T;
  previousRow: T;
  source?: string;
};

export type GridPluginHooks<T> = {
  onCellRender?: (ctx: CellRenderContext<T>) => CellRenderResult | void;
  onDataChange?: (ctx: DataChangeContext<T>) => void;
  renderOverlay?: () => React.ReactNode;
  renderBelow?: () => React.ReactNode;
};

export type GridPlugin<T> = {
  name: string;
  hooks?: GridPluginHooks<T>;
  api?: Record<string, any>;
};
