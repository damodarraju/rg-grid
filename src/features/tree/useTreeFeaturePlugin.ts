import { useMemo } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import type { CoreRow, FeaturePlugin } from "../../plugins/types";
import type { TreeConfig, TreePluginApi } from "./types";
import { useTreeModel } from "./useTreeModel";

type TreeFeaturePluginOptions<T> = {
  tree?: TreeConfig<T>;
};

const EMPTY_ROWS: CoreRow<never>[] = [];

export const useTreeFeaturePlugin = <T,>({
  tree,
}: TreeFeaturePluginOptions<T>): FeaturePlugin<T> => {
  const { transformRows, toggleNode, expandAll, collapseAll, isExpanded } =
    useTreeModel<T>({
    rows: EMPTY_ROWS as CoreRow<T>[],
    config: tree,
  });

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "tree",
      priority: FEATURE_PLUGIN_PRIORITY.tree,
      transformRows: (rows: CoreRow<T>[]) => transformRows(rows),
      getPublicApi: (): TreePluginApi => ({
        toggleNode,
        expandAll,
        collapseAll,
        isExpanded,
      }),
    }),
    [collapseAll, expandAll, isExpanded, toggleNode, transformRows],
  );
};
