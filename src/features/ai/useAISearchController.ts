import { useCallback, useRef, useState } from "react";
import type { Column } from "../../components/advancedTable";
import type {
  AISearchPlanExecutor,
  AISearchPlanValidator,
  AISearchExecutor,
  AISearchRequest,
  AISearchResult,
  AISearchState,
} from "./types";
import { executeAIQueryPlan, validateAIQueryPlan } from "./plan";

type UseAISearchControllerOptions<T> = {
  enabled: boolean;
  query: string;
  model: string;
  rows: T[];
  columns: Column<T>[];
  requestMetadata?: Record<string, unknown>;
  executor?: AISearchExecutor<T>;
  enablePlanExecution?: boolean;
  planValidator?: AISearchPlanValidator;
  planExecutor?: AISearchPlanExecutor<T>;
  onPlanValidationError?: (
    errors: string[],
    request: AISearchRequest<T>,
  ) => void;
  getRowId: (row: T, index: number) => string | number;
  getValue: (row: T, columnKey: string) => unknown;
  emptyQueryMessage?: string;
  onResult?: (result: AISearchResult, request: AISearchRequest<T>) => void;
  onError?: (error: string, request: AISearchRequest<T>) => void;
};

type RunAISearchParams = {
  query?: string;
  model?: string;
};

type AISearchController<T> = {
  state: AISearchState;
  runSearch: (params?: RunAISearchParams) => Promise<AISearchResult | null>;
  reset: () => void;
  setResult: (result: AISearchResult | null) => void;
};

const toErrorMessage = (error: unknown): string => {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "AI search failed. Please try again.";
};

export const useAISearchController = <T,>({
  enabled,
  query,
  model,
  rows,
  columns,
  requestMetadata,
  executor,
  enablePlanExecution = true,
  planValidator,
  planExecutor,
  onPlanValidationError,
  getRowId,
  getValue,
  emptyQueryMessage,
  onResult,
  onError,
}: UseAISearchControllerOptions<T>): AISearchController<T> => {
  const requestIdRef = useRef(0);
  const [state, setState] = useState<AISearchState>({
    status: "idle",
    query: "",
    model,
    result: null,
    error: null,
  });

  const runSearch = useCallback(
    async (params?: RunAISearchParams): Promise<AISearchResult | null> => {
      if (!enabled) {
        setState((prev) => ({
          ...prev,
          status: "error",
          error: "AI search is disabled for this grid.",
        }));
        return null;
      }

      const nextQuery = (params?.query ?? query).trim();
      const nextModel = params?.model ?? model;

      const request: AISearchRequest<T> = {
        query: nextQuery,
        model: nextModel,
        rows,
        columns,
        getRowId,
        getValue,
        metadata: requestMetadata,
      };

      if (!nextQuery) {
        const message =
          emptyQueryMessage ?? "Enter a prompt before running AI search.";
        setState((prev) => ({
          ...prev,
          status: "error",
          query: nextQuery,
          model: nextModel,
          error: message,
        }));
        onError?.(message, request);
        return null;
      }

      if (!executor) {
        const message =
          "No AI executor configured. Provide search.ai.executor to run AI search.";
        setState((prev) => ({
          ...prev,
          status: "error",
          query: nextQuery,
          model: nextModel,
          error: message,
        }));
        onError?.(message, request);
        return null;
      }

      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;

      setState((prev) => ({
        ...prev,
        status: "running",
        query: nextQuery,
        model: nextModel,
        error: null,
      }));

      try {
        const baseResult = await executor(request);
        let result = baseResult;

        if (enablePlanExecution && baseResult.plan) {
          const validator = planValidator ?? validateAIQueryPlan;
          const validation = validator(baseResult.plan, {
            columns: columns.map((column) => ({
              key: String(column.key),
              label: column.label,
            })),
          });

          if (validation.plan) {
            const executorFn = planExecutor ?? executeAIQueryPlan;
            result = executorFn(validation.plan, {
              request,
              baseResult: {
                ...baseResult,
                plan: validation.plan,
              },
            });
          } else if (validation.errors.length > 0) {
            onPlanValidationError?.(validation.errors, request);
            result = {
              ...baseResult,
              metadata: {
                ...(baseResult.metadata ?? {}),
                planExecution: {
                  applied: false,
                  errors: validation.errors,
                },
              },
            };
          }
        }

        if (requestIdRef.current !== requestId) {
          return null;
        }

        setState({
          status: "success",
          query: nextQuery,
          model: nextModel,
          result,
          error: null,
          lastCompletedAt: Date.now(),
        });
        onResult?.(result, request);
        return result;
      } catch (error) {
        if (requestIdRef.current !== requestId) {
          return null;
        }

        const message = toErrorMessage(error);
        setState((prev) => ({
          ...prev,
          status: "error",
          query: nextQuery,
          model: nextModel,
          error: message,
        }));
        onError?.(message, request);
        return null;
      }
    },
    [
      columns,
      emptyQueryMessage,
      enabled,
      enablePlanExecution,
      executor,
      getRowId,
      getValue,
      model,
      onError,
      onPlanValidationError,
      onResult,
      planExecutor,
      planValidator,
      query,
      requestMetadata,
      rows,
    ],
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setState({
      status: "idle",
      query: "",
      model,
      result: null,
      error: null,
    });
  }, [model]);

  const setResult = useCallback(
    (result: AISearchResult | null) => {
      setState((prev) => ({
        ...prev,
        status: result ? "success" : "idle",
        result,
        error: null,
        model,
      }));
    },
    [model],
  );

  return {
    state,
    runSearch,
    reset,
    setResult,
  };
};
