import React from "react";
import AIPromptBar from "../components/AIPromptBar";
import { parsePrompt, validatePromptResult } from "../parser/promptParser";
import type {
  AIProvider,
  GridAction,
  GridSchema,
  GridSchemaColumnType,
  PromptInterpreter,
  PromptResult,
} from "../types/nlq";
import type { FeaturePlugin, GridApi, GridContext } from "./types";

export type AIPromptPluginOptions<T> = {
  provider?: AIProvider;
  parser?: PromptInterpreter;
  placeholder?: string;
  suggestions?: string[];
  examples?: string[];
  onActionsApplied?: (result: PromptResult) => void;
  onError?: (error: Error) => void;
};

export type AIPromptPluginApi = {
  runPrompt: (prompt: string) => Promise<PromptResult>;
  getLastResult: () => PromptResult | null;
  getLastResponse: () => PromptResult | null;
  getLastError: () => string | null;
};

const resolveType = (value: unknown): GridSchemaColumnType => {
  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  if (value instanceof Date) return "date";
  return "unknown";
};

const inferColumnType = <T,>(
  rows: T[],
  columnKey: string,
  getValue: GridContext<T>["api"]["getValue"],
): GridSchemaColumnType => {
  for (const row of rows) {
    const value = getValue(row, columnKey);
    if (value === null || value === undefined) continue;
    return resolveType(value);
  }
  return "unknown";
};

const buildSchema = <T,>(ctx: GridContext<T>): GridSchema => {
  const rows = Array.isArray(ctx.options.data) ? ctx.options.data : [];
  return {
    columns: ctx.columns.map((column) => {
      const key = String(column.key);
      return {
        key,
        type: inferColumnType(rows, key, ctx.api.getValue),
      };
    }),
  };
};

const ensurePromptApi = <T,>(api: GridApi<T>): void => {
  if (!api.setFilter || !api.setSort || !api.setGroup || !api.setLimit) {
    throw new Error(
      "RGGrid AI prompt actions are not available on this grid instance.",
    );
  }
};

const dispatchAction = <T,>(api: GridApi<T>, action: GridAction): void => {
  if (action.type === "filter") {
    api.setFilter?.(action);
    return;
  }
  if (action.type === "sort") {
    api.setSort?.(action);
    return;
  }
  if (action.type === "group") {
    api.setGroup?.(action);
    return;
  }
  if (action.type === "limit") {
    api.setLimit?.(action);
    return;
  }
  if (!api.setAggregate) {
    throw new Error(
      "Aggregate prompt action is not supported on this RGGrid instance.",
    );
  }
  api.setAggregate(action);
};

const toError = (error: unknown): Error => {
  if (error instanceof Error) return error;
  return new Error("Prompt interpretation failed.");
};

export const aiPromptPlugin = <T extends Record<string, unknown>>({
  provider,
  parser = parsePrompt,
  placeholder,
  suggestions,
  examples,
  onActionsApplied,
  onError,
}: AIPromptPluginOptions<T> = {}): FeaturePlugin<T> => {
  let gridContext: GridContext<T> | null = null;
  let lastResult: PromptResult | null = null;
  let lastError: string | null = null;

  const runPrompt = async (prompt: string): Promise<PromptResult> => {
    if (!gridContext) {
      throw new Error("AI prompt plugin has not been initialized yet.");
    }

    ensurePromptApi(gridContext.api);

    try {
      const schema = buildSchema(gridContext);
      const localParsed = parser(prompt, schema);
      const localResult = localParsed
        ? validatePromptResult(localParsed, schema)
        : null;
      const localMatched = Boolean(localResult && localResult.actions.length > 0);

      const result = localMatched
        ? localResult!
        : provider
          ? validatePromptResult(await provider.interpret(prompt, schema), schema)
          : {
              actions: [],
              feedback: [
                "No matching prompt rule found. Try examples like 'Top 5 customers by revenue'.",
              ],
            };

      if (result.actions.length > 0) {
        gridContext.api.resetPromptActions?.();
      }
      result.actions.forEach((action) => {
        dispatchAction(gridContext!.api, action);
      });

      lastResult = result;
      lastError = null;
      onActionsApplied?.(result);
      return result;
    } catch (error) {
      const resolvedError = toError(error);
      lastError = resolvedError.message;
      onError?.(resolvedError);
      throw resolvedError;
    }
  };

  return {
    name: "aiPrompt",
    setup: (ctx) => {
      gridContext = ctx;
    },
    renderAbove: (ctx) => {
      if (ctx) {
        gridContext = ctx;
      }
      const runtimeContext = ctx ?? gridContext;

      return React.createElement(AIPromptBar, {
        onSubmitPrompt: runPrompt,
        placeholder,
        suggestions: suggestions ?? examples,
        promptMode: runtimeContext?.api.getPromptMode?.() ?? "regular",
        onModeChange: (mode) => {
          runtimeContext?.api.setPromptMode?.(mode);
        },
      });
    },
    getPublicApi: (): AIPromptPluginApi => ({
      runPrompt,
      getLastResult: () => lastResult,
      getLastResponse: () => lastResult,
      getLastError: () => lastError,
    }),
  };
};
