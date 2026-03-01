import { useMemo, useRef } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import { useWorkflow, type WorkflowConfig } from "../../hooks/useWorkflow";
import type {
  CoreRow,
  FeaturePlugin,
  GridContext,
  ViewRow,
} from "../../plugins/types";

export type WorkflowTone = "success" | "warning" | "danger" | "info" | "neutral";

export type WorkflowPluginApi<T> = {
  columnKey: string | null;
  allowTransitions: boolean;
  getState: (row: T) => string;
  getAllowedTransitions: (state: string) => string[];
  canTransition: (from: string, to: string) => boolean;
  transitionRow: (rowId: string | number, toState: string) => boolean;
};

type WorkflowFeaturePluginOptions<T> = {
  workflow?: WorkflowConfig<T>;
  onStateChange?: (row: T, newState: string) => void;
  getValue: (row: T, columnKey: string) => unknown;
};

const resolveTone = (state: string): WorkflowTone => {
  if (!state) return "neutral";
  const normalized = state.toLowerCase();
  if (
    normalized.includes("approve") ||
    normalized.includes("active") ||
    normalized.includes("success") ||
    normalized.includes("complete")
  ) {
    return "success";
  }
  if (
    normalized.includes("reject") ||
    normalized.includes("denied") ||
    normalized.includes("error") ||
    normalized.includes("fail")
  ) {
    return "danger";
  }
  if (
    normalized.includes("review") ||
    normalized.includes("pending") ||
    normalized.includes("risk") ||
    normalized.includes("hold")
  ) {
    return "warning";
  }
  if (
    normalized.includes("draft") ||
    normalized.includes("info") ||
    normalized.includes("queued")
  ) {
    return "info";
  }
  return "neutral";
};

export const useWorkflowFeaturePlugin = <T,>({
  workflow,
  onStateChange,
  getValue,
}: WorkflowFeaturePluginOptions<T>): FeaturePlugin<T> => {
  const workflowApi = useWorkflow(workflow, { getValue });
  const workflowColumnKey = workflow ? String(workflow.column) : null;
  const contextRef = useRef<GridContext<T> | null>(null);
  const rowStateMapRef = useRef(new Map<string, string>());

  return useMemo<FeaturePlugin<T>>(() => {
    return {
      name: "workflow",
      priority: FEATURE_PLUGIN_PRIORITY.workflow,
      setup: (ctx) => {
        contextRef.current = ctx;
      },
      finalizeRows: (rows: CoreRow<T>[]): ViewRow<T>[] => {
        if (!workflowApi || !workflowColumnKey) {
          rowStateMapRef.current = new Map();
          return rows.map((row) => ({
            id: row.id,
            original: row.original,
            visible: true,
            meta: { ...row.meta },
          }));
        }

        const nextStateMap = new Map<string, string>();
        const nextRows = rows.map((row) => {
          const state = workflowApi.getState(row.original);
          const allowedTransitions = workflowApi.getAllowedTransitions(state);
          nextStateMap.set(String(row.id), state);

          return {
            id: row.id,
            original: row.original,
            visible: true,
            meta: {
              ...row.meta,
              workflow: {
                state,
                tone: resolveTone(state),
                allowedTransitions,
              },
            },
          };
        });

        rowStateMapRef.current = nextStateMap;
        return nextRows;
      },
      onCellRender: (ctx) => {
        if (!workflowApi || !workflowColumnKey) return undefined;
        if (ctx.columnKey !== workflowColumnKey) return undefined;

        const state = workflowApi.getState(ctx.row);
        const transitions = workflowApi.getAllowedTransitions(state);
        const canTransition =
          workflowApi.allowTransitions &&
          transitions.length > 0 &&
          Boolean(state);

        return {
          dataAttrs: {
            "data-workflow-state": state || "unassigned",
            "data-workflow-tone": resolveTone(state),
            "data-workflow-can-transition": canTransition ? "true" : "false",
            "data-workflow-options":
              transitions.length > 0 ? transitions.join(",") : undefined,
          },
        };
      },
      getPublicApi: (): WorkflowPluginApi<T> => ({
        columnKey: workflowColumnKey,
        allowTransitions: workflowApi?.allowTransitions ?? false,
        getState: (row: T) => workflowApi?.getState(row) ?? "",
        getAllowedTransitions: (state: string) =>
          workflowApi?.getAllowedTransitions(state) ?? [],
        canTransition: (from: string, to: string) =>
          workflowApi?.canTransition(from, to) ?? false,
        transitionRow: (rowId: string | number, toState: string) => {
          if (!workflowApi || !workflowColumnKey) return false;

          const fromState = rowStateMapRef.current.get(String(rowId)) ?? "";
          if (!workflowApi.allowTransitions) return false;
          if (!workflowApi.canTransition(fromState, toState)) return false;

          const context = contextRef.current;
          if (!context) return false;

          const change = context.api.updateCell(
            rowId,
            workflowColumnKey,
            toState,
            "workflow",
          );

          if (change) {
            onStateChange?.(change.nextRow, toState);
            rowStateMapRef.current.set(String(rowId), toState);
            return true;
          }
          return false;
        },
      }),
    };
  }, [onStateChange, workflowApi, workflowColumnKey]);
};
