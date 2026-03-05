import React from "react";
import AIPromptBar from "../components/AIPromptBar";
import type { FeaturePlugin, GridApi, GridContext } from "./types";
import type {
  AIProvider,
  AIResponse,
  GridAction,
  GridSchema,
  GridSchemaColumnType,
} from "../types/ai";
import {
  buildAIPromptSystemMessage,
  parseAndValidateAIResponse,
} from "../types/ai";

export type AIPromptPluginOptions<T> = {
  provider: AIProvider;
  placeholder?: string;
  examples?: string[];
  buildSystemPrompt?: (schema: GridSchema) => string;
  onRawResponse?: (payload: string | AIResponse) => void;
  onActionsApplied?: (response: AIResponse) => void;
  onError?: (error: Error) => void;
};

export type AIPromptPluginApi = {
  runPrompt: (prompt: string) => Promise<AIResponse>;
  getLastRawResponse: () => string | AIResponse | null;
  getLastResponse: () => AIResponse | null;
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
  api.setLimit?.(action);
};

const toError = (error: unknown): Error => {
  if (error instanceof Error) return error;
  return new Error("AI prompt request failed.");
};

export const aiPromptPlugin = <T extends Record<string, unknown>>({
  provider,
  placeholder,
  examples,
  buildSystemPrompt = buildAIPromptSystemMessage,
  onRawResponse,
  onActionsApplied,
  onError,
}: AIPromptPluginOptions<T>): FeaturePlugin<T> => {
  let gridContext: GridContext<T> | null = null;
  let lastRawResponse: string | AIResponse | null = null;
  let lastResponse: AIResponse | null = null;
  let lastError: string | null = null;

  const runPrompt = async (prompt: string): Promise<AIResponse> => {
    if (!gridContext) {
      throw new Error("AI prompt plugin has not been initialized yet.");
    }

    ensurePromptApi(gridContext.api);

    try {
      const schema = buildSchema(gridContext);
      const payload = await provider.complete({
        systemPrompt: buildSystemPrompt(schema),
        userPrompt: prompt,
        schema,
      });
      lastRawResponse = payload;
      onRawResponse?.(payload);

      const response = parseAndValidateAIResponse(payload, schema);
      gridContext.api.resetPromptActions?.();
      response.actions.forEach((action) => {
        dispatchAction(gridContext!.api, action);
      });

      lastResponse = response;
      lastError = null;
      onActionsApplied?.(response);
      return response;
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
    renderAbove: () =>
      React.createElement(AIPromptBar, {
        onSubmitPrompt: runPrompt,
        placeholder,
        examples,
      }),
    getPublicApi: (): AIPromptPluginApi => ({
      runPrompt,
      getLastRawResponse: () => lastRawResponse,
      getLastResponse: () => lastResponse,
      getLastError: () => lastError,
    }),
  };
};
