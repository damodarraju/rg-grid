import type { GridSchemaColumn } from "../grid/columnManager";
import {
  type GridCommand,
  type GridCommandBatch,
} from "../grid/gridCommands";
import {
  buildAIQueryRequest,
  type BuildQueryRequestInput,
} from "../ai/promptBuilder";
import {
  createDefaultProviderManager,
  type AIProviderName,
  type AIQueryRequest,
  type ConversationMessage,
  type ProviderManager,
} from "../ai/providerManager";
import { translateAIResponse } from "../ai/queryTranslator";
import {
  validateAIResponse,
  type AIChartConfig,
} from "../ai/responseValidator";
import { resolveContinuationFromScope } from "../ai/queryScope";
import type { GridInstance, GridPlugin } from "../grid/pluginSystem";
import type { GridEngineSnapshot } from "../grid/coreEngine";
import { createQueryHistory } from "../grid/queryHistory";
import type { NLQPlugin } from "./nlqPlugin";

export type QueryScope = "auto" | "fresh" | "continue";

export type QueryHistoryItem = {
  id: string;
  prompt: string;
  provider: AIProviderName;
  scope: QueryScope;
  rawResponse: string;
  commands: GridCommand[];
  chartConfig: AIChartConfig | null;
  timestamp: string;
  errors: string[];
};

export type AIQueryPluginResult = {
  commands: GridCommand[];
  chartConfig: AIChartConfig | null;
  errors: string[];
  historyItem: QueryHistoryItem;
};

export type AIQueryPluginOptions = {
  schema: GridSchemaColumn[];
  providerManager?: ProviderManager;
  executeCommands: (commands: GridCommandBatch) => void;
  getCurrentCommands?: () => GridCommandBatch;
  parseNLQFallback?: (prompt: string, context: NLQFallbackContext) => GridCommandBatch;
  maxHistory?: number;
};

export type AIQueryGridPluginOptions = {
  schema?: GridSchemaColumn[];
  providerManager?: ProviderManager;
  maxHistory?: number;
  onExecute?: (snapshot: GridEngineSnapshot, commands: GridCommandBatch) => void;
  parseNLQFallback?: AIQueryPluginOptions["parseNLQFallback"];
};

export type NLQFallbackContext = {
  schema: GridSchemaColumn[];
  previousCommands: GridCommandBatch;
};

const createId = (): string =>
  `q_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;

const historyToConversation = (history: QueryHistoryItem[]): ConversationMessage[] => {
  return history.flatMap((item) => {
    return [
      { role: "user", content: item.prompt as string },
      {
        role: "assistant",
        content: JSON.stringify({
          commands: item.commands,
          chartConfig: item.chartConfig,
        }),
      },
    ];
  });
};

const RETRY_INSTRUCTIONS = [
  "RETRY MODE: previous response failed validation.",
  "Return strict JSON only.",
  "Allowed top-level keys for query responses: filters, groupBy, aggregate, sort, limit.",
  "Allowed top-level keys for chart responses: chart, groupBy, metric.",
  "When returning chart responses, return chart configuration only.",
  "Do not return JSX, HTML, table definitions, column definitions, or extra keys.",
].join("\n");

const buildRetryRequest = (
  request: AIQueryRequest,
  errors: string[],
): AIQueryRequest => {
  const retryErrors = errors.map((error) => `- ${error}`).join("\n");
  return {
    ...request,
    systemPrompt: `${request.systemPrompt}\n\n${RETRY_INSTRUCTIONS}`,
    userPrompt: `${request.userPrompt}\n\nPrevious response validation errors:\n${retryErrors}\n\nReturn corrected JSON only.`,
  };
};

export type AIQueryPlugin = {
  name: "aiQueryPlugin";
  runPrompt: (
    prompt: string,
    provider?: AIProviderName,
    scope?: QueryScope,
  ) => Promise<AIQueryPluginResult>;
  setProvider: (provider: AIProviderName) => void;
  getProvider: () => AIProviderName;
  getHistory: () => QueryHistoryItem[];
  clearHistory: () => void;
};

export const createAIQueryPlugin = (
  options: AIQueryPluginOptions,
): AIQueryPlugin => {
  const manager = options.providerManager ?? createDefaultProviderManager();
  const history: QueryHistoryItem[] = [];
  const queryHistory = createQueryHistory();
  const maxHistory = options.maxHistory ?? 12;

  const runPrompt = async (
    prompt: string,
    provider?: AIProviderName,
    scope: QueryScope = "auto",
  ): Promise<AIQueryPluginResult> => {
    const selectedProvider = provider ?? manager.getActiveProvider();
    const shouldContinue = resolveContinuationFromScope(scope, prompt);
    const historyScope = shouldContinue ? "continue" : "fresh";

    if (shouldContinue && queryHistory.getQueryHistory().length === 0) {
      const currentCommands = options.getCurrentCommands?.() ?? [];
      if (currentCommands.length > 0) {
        queryHistory.appendCommands(currentCommands, "fresh");
      }
    }

    if (!shouldContinue) {
      queryHistory.resetQueryHistory();
    }

    const buildInput: BuildQueryRequestInput = {
      prompt,
      schema: options.schema,
      history: shouldContinue ? historyToConversation(history) : [],
    };
    const previousCommands = shouldContinue ? queryHistory.getQueryHistory() : [];
    const fallbackContext: NLQFallbackContext = {
      schema: options.schema,
      previousCommands,
    };
    const collectedErrors: string[] = [];
    let rawResponse = "";
    let commands: GridCommand[] = [];
    let chartConfig: AIChartConfig | null = null;

    const request = buildAIQueryRequest(buildInput);
    const runValidatedAttempt = async (
      nextRequest: AIQueryRequest,
    ): Promise<{
      raw: string;
      translatedCommands: GridCommand[];
      chartConfig: AIChartConfig | null;
      validationErrors: string[];
    }> => {
      const response = await manager.complete(nextRequest, selectedProvider);
      // Deterministic AI pipeline: provider output -> validator -> translator -> commands.
      const validated = validateAIResponse(response, options.schema);
      return {
        raw: response,
        translatedCommands: translateAIResponse(validated, options.schema),
        chartConfig: validated.chartConfig,
        validationErrors: validated.errors,
      };
    };

    try {
      const firstAttempt = await runValidatedAttempt(request);
      rawResponse = firstAttempt.raw;
      chartConfig = firstAttempt.chartConfig;

      if (firstAttempt.validationErrors.length === 0) {
        if (chartConfig && firstAttempt.translatedCommands.length === 0) {
          commands = [];
        } else {
          commands = queryHistory.appendCommands(
            firstAttempt.translatedCommands,
            historyScope,
          );
        }
      } else {
        collectedErrors.push(
          ...firstAttempt.validationErrors.map((error) => `AI attempt 1: ${error}`),
        );

        const retryRequest = buildRetryRequest(request, firstAttempt.validationErrors);
        const retryAttempt = await runValidatedAttempt(retryRequest);
        rawResponse = retryAttempt.raw;
        chartConfig = retryAttempt.chartConfig;

        if (retryAttempt.validationErrors.length === 0) {
          if (chartConfig && retryAttempt.translatedCommands.length === 0) {
            commands = [];
          } else {
            commands = queryHistory.appendCommands(
              retryAttempt.translatedCommands,
              historyScope,
            );
          }
        } else {
          collectedErrors.push(
            ...retryAttempt.validationErrors.map((error) => `AI retry: ${error}`),
          );
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI query failed.";
      collectedErrors.push(`AI execution failed: ${message}`);
    }

    if (commands.length === 0 && !chartConfig && options.parseNLQFallback) {
      try {
        const fallbackCommands = options.parseNLQFallback(prompt, fallbackContext);
        if (Array.isArray(fallbackCommands) && fallbackCommands.length > 0) {
          commands = queryHistory.appendCommands(fallbackCommands, historyScope);
          collectedErrors.push("Applied NLQ fallback after AI validation failure.");
        } else {
          collectedErrors.push("NLQ fallback produced no commands.");
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "NLQ fallback execution failed.";
        collectedErrors.push(`NLQ fallback failed: ${message}`);
      }
    }

    if (commands.length > 0) {
      options.executeCommands(commands);
    }

    const historyItem: QueryHistoryItem = {
      id: createId(),
      prompt,
      provider: selectedProvider,
      scope,
      rawResponse,
      commands,
      chartConfig,
      timestamp: new Date().toISOString(),
      errors: collectedErrors,
    };

    history.push(historyItem);
    if (history.length > maxHistory) {
      history.shift();
    }

    return {
      commands,
      chartConfig,
      errors: collectedErrors,
      historyItem,
    };
  };

  return {
    name: "aiQueryPlugin",
    runPrompt,
    setProvider: (provider) => {
      manager.setActiveProvider(provider);
    },
    getProvider: () => manager.getActiveProvider(),
    getHistory: () => [...history],
    clearHistory: () => {
      history.splice(0, history.length);
      queryHistory.resetQueryHistory();
    },
  };
};

export const aiQueryPlugin = (
  options: AIQueryGridPluginOptions = {},
): GridPlugin => {
  const plugin: GridPlugin = {
    name: "aiQueryPlugin",
    install: (grid: GridInstance): void => {
      const api = createAIQueryPlugin({
        schema: options.schema ?? grid.getSchema(),
        providerManager: options.providerManager,
        maxHistory: options.maxHistory,
        parseNLQFallback: options.parseNLQFallback ?? ((prompt, context) => {
          const nlq = grid.getFeature<NLQPlugin>("nlqPlugin");
          if (!nlq) return [];
          const parsed = nlq.parse(prompt, {
            schema: context.schema,
            previousCommands: context.previousCommands,
          });
          return parsed.commands;
        }),
        executeCommands: (commands) => {
          // Engine execution path flows through `commandExecutor`.
          const snapshot = grid.execute(commands, "replace");
          options.onExecute?.(snapshot, commands);
        },
        getCurrentCommands: () => grid.getCommands(),
      });

      grid.setFeature<AIQueryPlugin>("aiQueryPlugin", api);
    },
  };

  return plugin;
};
