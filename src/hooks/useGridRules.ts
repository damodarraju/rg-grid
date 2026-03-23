import { useCallback, useEffect, useMemo, useState } from "react";

export type RuleAction = "error" | "warn" | "info";

export type RuleContext = {
  signal: AbortSignal;
  cache: Map<string, unknown>;
};

export type RuleCondition<T> = (
  value: unknown,
  row: T,
  context: RuleContext,
) => boolean | Promise<boolean>;

export type Rule<T> = {
  column: keyof T | string;
  condition: RuleCondition<T>;
  action: RuleAction;
  message: string;
};

export type RuleMatch<T> = {
  action: RuleAction;
  message: string;
  rule: Rule<T>;
  column: string;
  row: T;
  value: unknown;
};

export type CellRuleMeta<T> = {
  action: RuleAction;
  messages: string[];
  matches: RuleMatch<T>[];
};

export type GridRulesState<T> = {
  cellRules: Map<string, CellRuleMeta<T>>;
  getCellMeta: (rowId: string, column: string) => CellRuleMeta<T> | undefined;
};

type UseGridRulesOptions<T> = {
  getRowId?: (row: T, index: number) => string | number;
  getValue?: (row: T, column: string) => unknown;
};

const defaultGetValue = (obj: unknown, key: string): unknown => {
  if (!obj || typeof obj !== "object" || !key) return undefined;

  let current: unknown = obj;
  for (const part of key.split(".")) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
      continue;
    }
    return undefined;
  }

  return current;
};

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
  Boolean(
    value &&
      (typeof value === "object" || typeof value === "function") &&
      "then" in value &&
      typeof (value as PromiseLike<unknown>).then === "function",
  );

const getActionPriority = (action: RuleAction) => {
  switch (action) {
    case "error":
      return 3;
    case "warn":
      return 2;
    case "info":
      return 1;
    default:
      return 0;
  }
};

const resolveCellAction = <T,>(matches: RuleMatch<T>[]): RuleAction => {
  let highest: RuleAction = "info";
  let highestPriority = 0;
  matches.forEach((match) => {
    const priority = getActionPriority(match.action);
    if (priority > highestPriority) {
      highestPriority = priority;
      highest = match.action;
    }
  });
  return highest;
};

export const useGridRules = <T,>(
  data: T[],
  rules?: Rule<T>[],
  options: UseGridRulesOptions<T> = {},
): GridRulesState<T> => {
  const { getRowId, getValue = defaultGetValue } = options;

  const rulesByColumn = useMemo(() => {
    const map = new Map<string, Rule<T>[]>();
    if (!rules || rules.length === 0) return map;
    rules.forEach((rule) => {
      const columnKey = String(rule.column);
      const existing = map.get(columnKey);
      if (existing) {
        existing.push(rule);
      } else {
        map.set(columnKey, [rule]);
      }
    });
    return map;
  }, [rules]);

  const resolveRowId = useCallback(
    (row: T, index: number) => {
      const resolved = getRowId?.(row, index);
      if (resolved !== undefined && resolved !== null) {
        return String(resolved);
      }
      return String(index);
    },
    [getRowId],
  );

  const [cellRules, setCellRules] = useState<Map<string, CellRuleMeta<T>>>(
    () => new Map(),
  );

  useEffect(() => {
    if (!rules || rules.length === 0 || data.length === 0) {
      setCellRules(new Map());
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const context: RuleContext = {
      signal: controller.signal,
      cache: new Map(),
    };

    const evaluateRules = async () => {
      const next = new Map<string, CellRuleMeta<T>>();
      const pending: Promise<void>[] = [];

      data.forEach((row, rowIndex) => {
        const rowId = resolveRowId(row, rowIndex);

        rulesByColumn.forEach((columnRules, columnKey) => {
          const value = getValue(row, columnKey);
          const matches: RuleMatch<T>[] = [];
          const asyncTasks: Promise<void>[] = [];

          columnRules.forEach((rule) => {
            try {
              const result = rule.condition(value, row, context);
              if (isPromiseLike(result)) {
                asyncTasks.push(
                  result
                    .then((passed) => {
                      if (passed) {
                        matches.push({
                          action: rule.action,
                          message: rule.message,
                          rule,
                          column: columnKey,
                          row,
                          value,
                        });
                      }
                    })
                    .catch(() => {
                      // ignore rule failures
                    }),
                );
              } else if (result) {
                matches.push({
                  action: rule.action,
                  message: rule.message,
                  rule,
                  column: columnKey,
                  row,
                  value,
                });
              }
            } catch {
              // ignore rule failures
            }
          });

          const cellKey = `${rowId}::${columnKey}`;
          if (matches.length > 0) {
            next.set(cellKey, {
              action: resolveCellAction(matches),
              messages: matches.map((match) => match.message),
              matches,
            });
          }

          if (asyncTasks.length > 0) {
            pending.push(
              Promise.all(asyncTasks).then(() => {
                if (matches.length > 0) {
                  next.set(cellKey, {
                    action: resolveCellAction(matches),
                    messages: matches.map((match) => match.message),
                    matches,
                  });
                } else {
                  next.delete(cellKey);
                }
              }),
            );
          }
        });
      });

      if (cancelled) return;
      setCellRules(new Map(next));

      if (pending.length > 0) {
        await Promise.all(pending);
        if (!cancelled) {
          setCellRules(new Map(next));
        }
      }
    };

    void evaluateRules();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [data, rules, rulesByColumn, getValue, resolveRowId]);

  const getCellMeta = useCallback(
    (rowId: string, column: string) => {
      return cellRules.get(`${rowId}::${column}`);
    },
    [cellRules],
  );

  return { cellRules, getCellMeta };
};
