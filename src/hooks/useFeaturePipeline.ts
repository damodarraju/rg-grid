import { useEffect, useMemo, useRef } from "react";
import type { AdvancedTableProps, Column } from "../components/advancedTable";
import type {
  CoreRow,
  FeaturePlugin,
  GridApi,
  GridContext,
  ViewRow,
} from "../plugins/types";

type UseFeaturePipelineArgs<T> = {
  data: T[];
  columns: Column<T>[];
  plugins: FeaturePlugin<T>[];
  options: AdvancedTableProps<T>;
  api: GridApi<T>;
};

type FeaturePipelineResult<T> = {
  rows: ViewRow<T>[];
  pluginApis: Record<string, Record<string, unknown>>;
};

const resolvePriority = <T,>(plugin: FeaturePlugin<T>) => plugin.priority ?? 0;

export const sortFeaturePlugins = <T,>(
  plugins: FeaturePlugin<T>[],
): FeaturePlugin<T>[] => {
  return [...plugins].sort((left, right) => {
    const priorityDelta = resolvePriority(left) - resolvePriority(right);
    if (priorityDelta !== 0) return priorityDelta;
    return left.name.localeCompare(right.name);
  });
};

const defaultFinalizeRows = <T,>(rows: CoreRow<T>[]): ViewRow<T>[] => {
  return rows.map((row) => ({
    id: row.id,
    original: row.original,
    visible: true,
    meta: { ...row.meta },
  }));
};

const mergeViewRows = <T,>(
  baseRows: ViewRow<T>[],
  pluginRows: ViewRow<T>[],
): ViewRow<T>[] => {
  const nextRowsById = new Map<string, ViewRow<T>>();
  pluginRows.forEach((row) => {
    nextRowsById.set(String(row.id), row);
  });

  return baseRows.map((row) => {
    const pluginRow = nextRowsById.get(String(row.id));
    if (!pluginRow) return row;
    return {
      id: pluginRow.id,
      original: pluginRow.original,
      depth: pluginRow.depth ?? row.depth,
      visible: pluginRow.visible,
      meta: {
        ...row.meta,
        ...pluginRow.meta,
      },
    };
  });
};

export const useFeaturePipeline = <T,>({
  data,
  columns,
  plugins,
  options,
  api,
}: UseFeaturePipelineArgs<T>): FeaturePipelineResult<T> => {
  const context = useMemo<GridContext<T>>(
    () => ({
      columns,
      options,
      api,
    }),
    [columns, options, api],
  );

  const orderedPlugins = useMemo(() => sortFeaturePlugins(plugins), [plugins]);

  // setup() is effectful by contract and must only run once per plugin instance.
  const initializedPluginsRef = useRef(new WeakSet<FeaturePlugin<T>>());
  useEffect(() => {
    orderedPlugins.forEach((plugin) => {
      if (!plugin.setup || initializedPluginsRef.current.has(plugin)) return;
      plugin.setup(context);
      initializedPluginsRef.current.add(plugin);
    });
  }, [orderedPlugins, context]);

  const coreRows = useMemo<CoreRow<T>[]>(() => {
    return data.map((original, index) => ({
      id: api.getRowId(original, index),
      original,
      meta: {
        index,
      },
    }));
  }, [api, data]);

  const transformedRows = useMemo(() => {
    return orderedPlugins.reduce<CoreRow<T>[]>((rows, plugin) => {
      if (!plugin.transformRows) return rows;
      return plugin.transformRows(rows, context);
    }, coreRows);
  }, [context, coreRows, orderedPlugins]);

  const rows = useMemo<ViewRow<T>[]>(() => {
    const baseRows = defaultFinalizeRows(transformedRows);
    return orderedPlugins.reduce<ViewRow<T>[]>((resolvedRows, plugin) => {
      if (!plugin.finalizeRows) return resolvedRows;
      const pluginRows = plugin.finalizeRows(transformedRows, context);
      return mergeViewRows(resolvedRows, pluginRows);
    }, baseRows);
  }, [context, orderedPlugins, transformedRows]);

  const pluginApis = useMemo(() => {
    const apiRegistry: Record<string, Record<string, unknown>> = {};
    orderedPlugins.forEach((plugin) => {
      const publicApi = plugin.getPublicApi?.();
      if (!publicApi) return;
      apiRegistry[plugin.name] = publicApi;
    });
    return apiRegistry;
  }, [orderedPlugins]);

  return {
    rows,
    pluginApis,
  };
};
