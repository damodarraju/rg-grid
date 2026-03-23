import {
  type AdvancedTableProps as RGGridProps,
  type Column,
  type RGGridHandle,
} from "./advancedTable";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import type { AIClientEndpoints } from "../ai/client";
import { applyGroupBy } from "../ai/groupByTransform";
import { AIActionBadge } from "./AIActionBadge";
import { AICommandBar, type AICommandBarProps } from "./AICommandBar";
import { AIGridErrorBoundary } from "./AIGridErrorBoundary";
import { InsightsPanel } from "./InsightsPanel";
import { PromptContextBar } from "./PromptContextBar";
import { RuleSuggestionsPanel } from "./RuleSuggestionsPanel";
import { useAICommand } from "../hooks/useAICommand";
import { useAIGridStore } from "../store/aiGridStore";
import RGGrid from "./advancedTable";
import { useFilteringFeaturePlugin } from "../features/filtering/useFilteringFeaturePlugin";
import { useSortingFeaturePlugin } from "../features/sorting/useSortingFeaturePlugin";

type AnyRow = Record<string, unknown>;

export interface AIEnhancedGridUIOptions {
  showActionBadge?: boolean;
  showPromptContextBar?: boolean;
  showInsightsPanel?: boolean;
  showRuleSuggestionsPanel?: boolean;
  statusPanelContainerClassName?: string;
}

export interface AIEnhancedGridProps<T extends AnyRow> {
  data: T[];
  columns: Column<T>[];
  baseProps?: Partial<RGGridProps<T>>;
  externalPrompt?: string;
  endpoints?: AIClientEndpoints;
  commandBarProps?: Omit<AICommandBarProps, "onSubmit" | "onRetry">;
  ui?: AIEnhancedGridUIOptions;
}

const fallbackGetRowId = (row: AnyRow, index: number): string | number => {
  const candidate = (row as { id?: unknown }).id;
  if (typeof candidate === "string" || typeof candidate === "number") {
    return candidate;
  }
  return index;
};

export function AIEnhancedGrid<T extends AnyRow>({
  data,
  columns,
  baseProps = {},
  externalPrompt,
  endpoints,
  commandBarProps,
  ui,
}: AIEnhancedGridProps<T>) {
  const gridRef = useRef<RGGridHandle>(null);
  const prevExternalPromptRef = useRef<string | undefined>(undefined);
  const anyBaseProps = baseProps as Partial<RGGridProps<AnyRow>>;
  const anyColumns = columns as unknown as Column<AnyRow>[];
  const anyData = data as AnyRow[];

  const intentProps = useAIGridStore((state) => state.intentProps);
  const groupByField = useAIGridStore((state) => state.groupByField);
  const aiSort = useAIGridStore((state) => state.sort);
  const aiFilter = useAIGridStore((state) => state.filter);
  const columnOrder = useAIGridStore((state) => state.columnOrder);

  const columnNames = useMemo(
    () => columns.map((column) => String(column.key)),
    [columns],
  );
  const { submit, confirmPending, applyRuleSuggestion } = useAICommand({
    columnNames,
    baseProps: anyBaseProps,
    rawData: anyData,
    endpoints,
  });

  const handleRetry = useCallback(() => {
    const lastFailedPrompt = useAIGridStore.getState().lastFailedPrompt;
    if (lastFailedPrompt) {
      void submit(lastFailedPrompt);
    }
  }, [submit]);

  useEffect(() => {
    if (
      externalPrompt &&
      externalPrompt !== prevExternalPromptRef.current
    ) {
      prevExternalPromptRef.current = externalPrompt;
      void submit(externalPrompt);
    }
  }, [externalPrompt, submit]);

  const resolvedData = useMemo(() => {
    if (!groupByField) return anyData;
    return applyGroupBy(anyData, groupByField);
  }, [anyData, groupByField]);

  const resolvedColumns = useMemo<Column<AnyRow>[]>(() => {
    if (!groupByField) return anyColumns;

    const withGuards = anyColumns.map((col) => {
      const isGroupedCol = String(col.key) === groupByField;
      const originalRender = col.render;

      if (isGroupedCol) {
        return {
          ...col,
          render: (value: unknown, row: AnyRow) => {
            if (row.__isGroupHeader) {
              const count = row.__groupCount as number | undefined;
              return (
                <span
                  style={{
                    alignItems: "center",
                    display: "flex",
                    fontWeight: 600,
                    gap: "0.5rem",
                  }}
                >
                  <span>{String(value ?? "(blank)")}</span>
                  {count !== undefined && (
                    <span
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 400,
                        opacity: 0.6,
                      }}
                    >
                      {count} {count === 1 ? "row" : "rows"}
                    </span>
                  )}
                </span>
              );
            }
            if (typeof originalRender === "function") {
              return originalRender(value, row);
            }
            return value as React.ReactNode;
          },
        };
      }

      return {
        ...col,
        render: (value: unknown, row: AnyRow) => {
          if (row.__isGroupHeader) return null;
          if (typeof originalRender === "function") {
            return originalRender(value, row);
          }
          return value as React.ReactNode;
        },
      };
    });

    const groupedIndex = withGuards.findIndex(
      (column) => String(column.key) === groupByField,
    );
    if (groupedIndex <= 0) return withGuards;

    const reordered = [...withGuards];
    const [groupedCol] = reordered.splice(groupedIndex, 1);
    reordered.unshift(groupedCol);
    return reordered;
  }, [anyColumns, groupByField]);

  const finalColumns = useMemo<Column<AnyRow>[]>(() => {
    if (!columnOrder || columnOrder.length === 0) return resolvedColumns;

    const byKey = new Map(
      resolvedColumns.map((column) => [String(column.key), column]),
    );

    if (groupByField) {
      const groupedCol = byKey.get(groupByField);
      const remaining = resolvedColumns.filter(
        (column) => String(column.key) !== groupByField,
      );
      const remainingByKey = new Map(
        remaining.map((column) => [String(column.key), column]),
      );
      const seen = new Set<string>();
      const orderedRemaining: Column<AnyRow>[] = [];

      for (const key of columnOrder) {
        if (key === groupByField) continue;
        const column = remainingByKey.get(key);
        if (column) {
          orderedRemaining.push(column);
          seen.add(key);
        }
      }

      for (const column of remaining) {
        const key = String(column.key);
        if (!seen.has(key)) {
          orderedRemaining.push(column);
        }
      }

      if (groupedCol) {
        return [groupedCol, ...orderedRemaining];
      }
      return orderedRemaining;
    }

    const seen = new Set<string>();
    const ordered: Column<AnyRow>[] = [];

    for (const key of columnOrder) {
      const column = byKey.get(key);
      if (column) {
        ordered.push(column);
        seen.add(key);
      }
    }

    for (const column of resolvedColumns) {
      const key = String(column.key);
      if (!seen.has(key)) {
        ordered.push(column);
      }
    }

    return ordered;
  }, [columnOrder, groupByField, resolvedColumns]);

  const aiFilteringPlugin = useFilteringFeaturePlugin<AnyRow>(
    aiFilter
      ? {
          columnFilters: { [aiFilter.column]: [aiFilter.value] },
          globalFilter: "",
        }
      : { columnFilters: {}, globalFilter: "" },
  );

  const aiSortingPlugin = useSortingFeaturePlugin<AnyRow>(
    aiSort
      ? { sortConfig: aiSort, enabled: true }
      : { sortConfig: { key: "", direction: "asc" as const }, enabled: false },
  );

  const mergedPlugins = useMemo(() => {
    const basePlugins = Array.isArray(anyBaseProps.plugins)
      ? anyBaseProps.plugins
      : [];
    const aiPlugins = [
      ...(aiFilter ? [aiFilteringPlugin] : []),
      ...(aiSort ? [aiSortingPlugin] : []),
    ];
    return [...basePlugins, ...aiPlugins];
  }, [
    aiFilter,
    aiSort,
    aiFilteringPlugin,
    aiSortingPlugin,
    anyBaseProps.plugins,
  ]);

  const intentPropsWithoutPlugins = { ...intentProps };
  delete (intentPropsWithoutPlugins as { plugins?: unknown }).plugins;

  const resolvedProps: RGGridProps<AnyRow> = {
    ...anyBaseProps,
    ...intentPropsWithoutPlugins,
    data: resolvedData,
    columns: finalColumns,
    plugins: mergedPlugins,
    getRowId: groupByField
      ? (row, index) => {
          const syntheticId = row.__id;
          if (
            typeof syntheticId === "string" ||
            typeof syntheticId === "number"
          ) {
            return syntheticId;
          }
          return `ai-row-${index}`;
        }
      : (anyBaseProps.getRowId as
            | ((row: AnyRow, index: number) => string | number)
            | undefined) ?? fallbackGetRowId,
  };

  return (
    <div className="flex h-full flex-col">
      <AICommandBar
        onSubmit={submit}
        onRetry={handleRetry}
        {...commandBarProps}
        providerSelectorProps={{
          providersEndpoint: endpoints?.providersPath,
          ...commandBarProps?.providerSelectorProps,
        }}
      />
      <div
        className={
          ui?.statusPanelContainerClassName ??
          "mb-2 max-h-[42%] min-h-0 space-y-2 overflow-y-auto pr-1"
        }
      >
        {(ui?.showActionBadge ?? true) && (
          <AIActionBadge onConfirm={confirmPending} />
        )}
        {(ui?.showPromptContextBar ?? true) && <PromptContextBar />}
        {(ui?.showInsightsPanel ?? true) && <InsightsPanel />}
        {(ui?.showRuleSuggestionsPanel ?? true) && (
          <RuleSuggestionsPanel onApply={applyRuleSuggestion} />
        )}
      </div>
      <div className="min-h-0 flex-1">
        <AIGridErrorBoundary onReset={() => useAIGridStore.getState().reset()}>
          <RGGrid ref={gridRef} {...resolvedProps} />
        </AIGridErrorBoundary>
      </div>
    </div>
  );
}
