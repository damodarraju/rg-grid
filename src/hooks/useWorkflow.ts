import { useCallback, useMemo } from "react";

export type WorkflowConfig<T> = {
  column: keyof T | string;
  states: string[];
  transitions: Record<string, string[]>;
  allowTransitions?: boolean;
};

export type WorkflowApi<T> = {
  getState: (row: T) => string;
  getAllowedTransitions: (state: string) => string[];
  canTransition: (from: string, to: string) => boolean;
  allowTransitions: boolean;
};

type UseWorkflowOptions<T> = {
  getValue?: (row: T, column: string) => unknown;
};

const defaultGetValue = (row: unknown, key: string): unknown => {
  if (!row || typeof row !== "object" || !key) return undefined;

  let current: unknown = row;
  for (const part of key.split(".")) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
      continue;
    }
    return undefined;
  }

  return current;
};

export const useWorkflow = <T,>(
  workflow?: WorkflowConfig<T>,
  options: UseWorkflowOptions<T> = {},
): WorkflowApi<T> | null => {
  const { getValue = defaultGetValue } = options;

  const transitionMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    if (!workflow) return map;
    Object.entries(workflow.transitions || {}).forEach(([from, tos]) => {
      map.set(from, new Set(tos));
    });
    return map;
  }, [workflow]);

  const allowTransitions = workflow?.allowTransitions ?? true;

  const getState = useCallback(
    (row: T) => {
      if (!workflow) return "";
      const value = getValue(row, String(workflow.column));
      return value === undefined || value === null ? "" : String(value);
    },
    [workflow, getValue],
  );

  const getAllowedTransitions = useCallback(
    (state: string) => {
      if (!workflow) return [];
      const set = transitionMap.get(state);
      return set ? Array.from(set) : [];
    },
    [workflow, transitionMap],
  );

  const canTransition = useCallback(
    (from: string, to: string) => {
      if (!workflow) return false;
      return transitionMap.get(from)?.has(to) ?? false;
    },
    [workflow, transitionMap],
  );

  if (!workflow) return null;

  return { getState, getAllowedTransitions, canTransition, allowTransitions };
};
