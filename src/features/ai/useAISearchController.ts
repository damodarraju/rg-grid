import { useCallback, useRef, useState } from "react";
import type { Column } from "../../components/advancedTable";
import type {
  AISearchExecutor,
  AISearchRequest,
  AISearchResult,
  AISearchState,
} from "./types";

type UseAISearchControllerOptions<T> = {
  enabled: boolean;
  query: string;
  model: string;
  rows: T[];
  columns: Column<T>[];
  executor?: AISearchExecutor<T>;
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
  executor,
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
        const result = await executor(request);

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
      executor,
      getRowId,
      getValue,
      model,
      onError,
      onResult,
      query,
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
