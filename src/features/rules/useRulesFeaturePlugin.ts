import { useMemo } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import {
  useGridRules,
  type CellRuleMeta,
  type Rule,
} from "../../hooks/useGridRules";
import type { CoreRow, FeaturePlugin, ViewRow } from "../../plugins/types";

export type RulesPluginApi<T> = {
  getCellMeta: (rowId: string, columnKey: string) => CellRuleMeta<T> | undefined;
};

type RulesFeaturePluginOptions<T> = {
  data: T[];
  rules?: Rule<T>[];
  getRowId: (row: T, index: number) => string | number;
  getValue: (row: T, columnKey: string) => unknown;
};

export const useRulesFeaturePlugin = <T,>({
  data,
  rules,
  getRowId,
  getValue,
}: RulesFeaturePluginOptions<T>): FeaturePlugin<T> => {
  const resolveRuleRowId = useMemo(
    () => (row: T, index: number) => String(getRowId(row, index)),
    [getRowId],
  );

  const { cellRules, getCellMeta } = useGridRules<T>(data, rules, {
    getRowId: resolveRuleRowId,
    getValue,
  });

  const rowRuleCount = useMemo(() => {
    const next = new Map<string, number>();
    cellRules.forEach((_, key) => {
      const [rowId] = key.split("::");
      next.set(rowId, (next.get(rowId) ?? 0) + 1);
    });
    return next;
  }, [cellRules]);

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "rules",
      priority: FEATURE_PLUGIN_PRIORITY.rules,
      finalizeRows: (rows: CoreRow<T>[]): ViewRow<T>[] =>
        rows.map((row) => {
          const rowId = String(row.id);
          return {
            id: row.id,
            original: row.original,
            visible: true,
            meta: {
              ...row.meta,
              ruleCount: rowRuleCount.get(rowId) ?? 0,
            },
          };
        }),
      onCellRender: (ctx) => {
        const meta = getCellMeta(ctx.rowId, ctx.columnKey);
        if (!meta) return undefined;

        const message = meta.messages.filter(Boolean).join(" • ");
        return {
          className: `rg-rule-cell rg-rule-${meta.action}`,
          dataAttrs: {
            "data-rule": meta.action,
            "data-rule-count":
              meta.matches.length > 0 ? String(meta.matches.length) : undefined,
            "data-rule-message": message || undefined,
          },
        };
      },
      getPublicApi: (): RulesPluginApi<T> => ({
        getCellMeta,
      }),
    }),
    [getCellMeta, rowRuleCount],
  );
};
