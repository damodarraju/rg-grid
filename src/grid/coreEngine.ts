import {
  buildDatasetSchema,
  createColumnWidthState,
  resizeColumnWidth,
  type ColumnWidthState,
  type GridColumnDefinition,
  type GridRow,
  type GridSchemaColumn,
} from "./columnManager";
import {
  executeCommands,
  type CommandExecutionResult,
} from "./commandExecutor";
import {
  replaceCommandByType,
  type GridCommand,
  type GridCommandBatch,
} from "./gridCommands";

export type GridEngineSnapshot = {
  schema: GridSchemaColumn[];
  columns: GridColumnDefinition<any>[];
  rawRows: GridRow[];
  rows: GridRow[];
  pagedRows: GridRow[];
  commands: GridCommand[];
  page: number;
  pageSize: number;
  totalPages: number;
  selectedRowIds: Array<string | number>;
  columnWidths: ColumnWidthState;
  errors: string[];
  summary: CommandExecutionResult["summary"];
};

export type GridEnginePlugin = {
  name: string;
  beforeExecute?: (
    commands: GridCommandBatch,
    snapshot: GridEngineSnapshot,
  ) => GridCommandBatch;
  afterExecute?: (
    result: CommandExecutionResult,
    snapshot: GridEngineSnapshot,
  ) => void;
};

export type CoreEngineOptions<T extends GridRow> = {
  rows: T[];
  columns?: GridColumnDefinition<T>[];
  pageSize?: number;
  plugins?: GridEnginePlugin[];
};

const DEFAULT_PAGE_SIZE = 20;

const clampPage = (page: number, totalPages: number): number => {
  if (totalPages <= 0) return 1;
  return Math.min(Math.max(page, 1), totalPages);
};

export class CoreEngine<T extends GridRow> {
  private rawRows: T[];

  private processedRows: GridRow[];

  private schema: GridSchemaColumn[];

  private columns: GridColumnDefinition<T>[];

  private commands: GridCommand[];

  private plugins: GridEnginePlugin[];

  private page: number;

  private pageSize: number;

  private selectedRowIds: Set<string | number>;

  private columnWidths: ColumnWidthState;

  private lastErrors: string[];

  private lastSummary: CommandExecutionResult["summary"];

  constructor(options: CoreEngineOptions<T>) {
    this.rawRows = Array.isArray(options.rows) ? [...options.rows] : [];
    this.columns = options.columns ? [...options.columns] : [];
    this.schema = buildDatasetSchema(this.rawRows, this.columns);
    this.commands = [];
    this.plugins = options.plugins ? [...options.plugins] : [];
    this.page = 1;
    this.pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
    this.selectedRowIds = new Set();
    this.columnWidths = createColumnWidthState(this.columns);
    this.lastErrors = [];
    this.lastSummary = {
      totalRows: this.rawRows.length,
      filteredRows: this.rawRows.length,
    };

    this.processedRows = [...this.rawRows];
  }

  registerPlugin(plugin: GridEnginePlugin): void {
    this.plugins.push(plugin);
  }

  setPlugins(plugins: GridEnginePlugin[]): void {
    this.plugins = Array.isArray(plugins) ? [...plugins] : [];
  }

  getPlugins(): GridEnginePlugin[] {
    return [...this.plugins];
  }

  setRows(rows: T[]): GridEngineSnapshot {
    this.rawRows = Array.isArray(rows) ? [...rows] : [];
    this.schema = buildDatasetSchema(this.rawRows, this.columns);
    return this.execute(this.commands, "replace");
  }

  setColumns(columns: GridColumnDefinition<T>[]): GridEngineSnapshot {
    this.columns = [...columns];
    this.schema = buildDatasetSchema(this.rawRows, this.columns);
    this.columnWidths = createColumnWidthState(columns);
    return this.execute(this.commands, "replace");
  }

  setPage(page: number): GridEngineSnapshot {
    this.page = clampPage(page, this.getTotalPages());
    return this.getSnapshot();
  }

  setPageSize(pageSize: number): GridEngineSnapshot {
    this.pageSize = Math.max(1, Math.floor(pageSize));
    this.page = clampPage(this.page, this.getTotalPages());
    return this.getSnapshot();
  }

  sort(column: string, direction: "asc" | "desc"): GridEngineSnapshot {
    return this.execute(
      replaceCommandByType(this.commands, {
        type: "sort",
        column,
        direction,
      }),
      "replace",
    );
  }

  filter(column: string, operator: string, value: unknown): GridEngineSnapshot {
    return this.execute(
      replaceCommandByType(this.commands, {
        type: "filter",
        column,
        operator,
        value,
      }),
      "replace",
    );
  }

  groupBy(column: string): GridEngineSnapshot {
    return this.execute(
      replaceCommandByType(this.commands, {
        type: "group",
        column,
      }),
      "replace",
    );
  }

  aggregate(column: string, type: "sum" | "avg" | "count"): GridEngineSnapshot {
    const nextCommand: GridCommand = {
      type: "aggregate",
      column,
      fn: type,
    };

    const withoutSameAggregate = this.commands.filter((command) => {
      return !(
        command.type === "aggregate" &&
        command.column.toLowerCase() === column.toLowerCase()
      );
    });

    return this.execute([...withoutSameAggregate, nextCommand], "replace");
  }

  limit(value: number): GridEngineSnapshot {
    return this.execute(
      replaceCommandByType(this.commands, {
        type: "limit",
        value,
      }),
      "replace",
    );
  }

  search(query: string, columns?: string[]): GridEngineSnapshot {
    const trimmed = query.trim();
    const nextCommands = replaceCommandByType(this.commands, {
      type: "search",
      query: trimmed,
      ...(Array.isArray(columns) && columns.length > 0 ? { columns } : {}),
    });
    return this.execute(nextCommands, "replace");
  }

  execute(commands: GridCommandBatch, mode: "replace" | "append" = "replace"): GridEngineSnapshot {
    const nextCommands = mode === "append" ? [...this.commands, ...commands] : [...commands];

    let intercepted = nextCommands;
    const preSnapshot = this.getSnapshot();
    this.plugins.forEach((plugin) => {
      if (!plugin.beforeExecute) return;
      intercepted = plugin.beforeExecute(intercepted, preSnapshot);
    });

    const result = executeCommands(this.rawRows, intercepted, this.schema);
    this.processedRows = result.rows;
    this.commands = result.commands;
    this.lastErrors = result.errors;
    this.lastSummary = result.summary;

    this.page = clampPage(this.page, this.getTotalPages());

    const postSnapshot = this.getSnapshot();
    this.plugins.forEach((plugin) => {
      plugin.afterExecute?.(result, postSnapshot);
    });

    return postSnapshot;
  }

  clearCommands(): GridEngineSnapshot {
    return this.execute([], "replace");
  }

  getSchema(): GridSchemaColumn[] {
    return [...this.schema];
  }

  getCommands(): GridCommand[] {
    return [...this.commands];
  }

  getRows(): GridRow[] {
    return [...this.processedRows];
  }

  getPagedRows(): GridRow[] {
    const start = (this.page - 1) * this.pageSize;
    const end = start + this.pageSize;
    return this.processedRows.slice(start, end);
  }

  getTotalPages(): number {
    return Math.max(1, Math.ceil(this.processedRows.length / this.pageSize));
  }

  toggleRowSelection(rowId: string | number): GridEngineSnapshot {
    if (this.selectedRowIds.has(rowId)) {
      this.selectedRowIds.delete(rowId);
    } else {
      this.selectedRowIds.add(rowId);
    }
    return this.getSnapshot();
  }

  clearSelection(): GridEngineSnapshot {
    this.selectedRowIds.clear();
    return this.getSnapshot();
  }

  resizeColumn(columnKey: string, nextWidth: number): GridEngineSnapshot {
    this.columnWidths = resizeColumnWidth(
      this.columns,
      this.columnWidths,
      columnKey,
      nextWidth,
    );
    return this.getSnapshot();
  }

  getSnapshot(): GridEngineSnapshot {
    const totalPages = this.getTotalPages();
    const page = clampPage(this.page, totalPages);

    return {
      schema: [...this.schema],
      columns: [...this.columns],
      rawRows: [...this.rawRows],
      rows: [...this.processedRows],
      pagedRows: this.getPagedRows(),
      commands: [...this.commands],
      page,
      pageSize: this.pageSize,
      totalPages,
      selectedRowIds: Array.from(this.selectedRowIds),
      columnWidths: { ...this.columnWidths },
      errors: [...this.lastErrors],
      summary: { ...this.lastSummary },
    };
  }
}

export const createCoreEngine = <T extends GridRow>(
  options: CoreEngineOptions<T>,
): CoreEngine<T> => {
  return new CoreEngine(options);
};
