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

const MAX_AUTO_SUGGESTIONS = 8;

const normalizeSuggestion = (value: string): string => value.trim();

const dedupeSuggestions = (suggestions: string[], max: number): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  suggestions.forEach((entry) => {
    const value = normalizeSuggestion(entry);
    if (!value) return;
    const key = value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(value);
  });

  return result.slice(0, max);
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

const buildAutoSuggestions = <T,>(ctx: GridContext<T>): string[] => {
  const schema = buildSchema(ctx);
  const rows = Array.isArray(ctx.options.data) ? ctx.options.data : [];
  const sampleRows = rows.slice(0, 250);

  const stringCandidates = schema.columns
    .filter((column) => column.type === "string")
    .map((column) => column.key);
  const numberCandidates = schema.columns
    .filter((column) => column.type === "number")
    .map((column) => column.key);

  const dimensionColumns = (() => {
    const scored = stringCandidates
      .map((key) => {
        const unique = new Set<string>();
        for (const row of sampleRows) {
          const value = ctx.api.getValue(row, key);
          if (value === null || value === undefined) continue;
          const text = String(value).trim();
          if (!text) continue;
          unique.add(text);
          if (unique.size > 60) break;
        }
        return { key, uniqueCount: unique.size };
      })
      .filter((entry) => entry.uniqueCount >= 2)
      .sort((left, right) => left.uniqueCount - right.uniqueCount);

    return scored.map((entry) => entry.key);
  })();

  const metricColumn = (() => {
    const scores = numberCandidates.map((key) => {
      let score = 0;
      sampleRows.forEach((row) => {
        const raw = ctx.api.getValue(row, key);
        if (typeof raw === "number" && Number.isFinite(raw)) {
          score += Math.abs(raw);
          return;
        }
        if (typeof raw === "string" && raw.trim().length > 0) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) {
            score += Math.abs(parsed);
          }
        }
      });
      return { key, score };
    });

    scores.sort((left, right) => right.score - left.score);
    return scores[0]?.key ?? numberCandidates[0] ?? null;
  })();

  const primaryDimension = dimensionColumns[0] ?? stringCandidates[0] ?? null;
  const secondaryDimension = dimensionColumns[1] ?? stringCandidates[1] ?? null;

  const threshold = (() => {
    if (!metricColumn) return null;
    let max = 0;
    let sawValue = false;
    sampleRows.forEach((row) => {
      const raw = ctx.api.getValue(row, metricColumn);
      const value =
        typeof raw === "number" && Number.isFinite(raw)
          ? raw
          : typeof raw === "string" && raw.trim().length > 0
            ? Number(raw)
            : NaN;
      if (!Number.isFinite(value)) return;
      sawValue = true;
      max = Math.max(max, value);
    });
    if (!sawValue) return null;
    return Math.max(1, Math.round(max * 0.8));
  })();

  const suggestions: string[] = [];

  if (metricColumn) {
    suggestions.push(`Top 10 rows by ${metricColumn}`);
    suggestions.push(`Sort by ${metricColumn} desc`);
    if (threshold !== null) {
      suggestions.push(`${metricColumn} > ${threshold}`);
    }
  }

  if (metricColumn && primaryDimension) {
    suggestions.push(`Total ${metricColumn} by ${primaryDimension}`);
    suggestions.push(`Average ${metricColumn} by ${primaryDimension}`);
    suggestions.push(`Group ${metricColumn} by ${primaryDimension}`);
  }

  if (metricColumn && primaryDimension && secondaryDimension) {
    suggestions.push(`Total ${metricColumn} by ${primaryDimension} then ${secondaryDimension}`);
    suggestions.push(
      `Average ${metricColumn} by ${primaryDimension} then ${secondaryDimension}`,
    );
    suggestions.push(`Group by ${primaryDimension} then ${secondaryDimension}`);
  }

  suggestions.push("Show 20");

  return dedupeSuggestions(suggestions, MAX_AUTO_SUGGESTIONS);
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
                "No matching prompt rule found. Try: 'group by <column>', '<metric> > 1000', 'sort by <column> desc', or 'show 20'.",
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

      const shouldAutogenerate = !suggestions?.length && !examples?.length && Boolean(gridContext);
      const autogenerated = shouldAutogenerate && gridContext ? buildAutoSuggestions(gridContext) : undefined;
      return React.createElement(AIPromptBar, {
        onSubmitPrompt: runPrompt,
        placeholder,
        suggestions,
        examples: examples ?? autogenerated,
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
