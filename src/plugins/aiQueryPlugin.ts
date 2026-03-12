import type { GridSchemaColumn } from "../grid/columnManager";
import {
  mergeFollowUpCommands,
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
  type ConversationMessage,
  type ProviderManager,
} from "../ai/providerManager";
import { translateAIResponse, type ChartIntent } from "../ai/queryTranslator";
import { resolveContinuationFromScope } from "../ai/queryScope";
import type { GridPlugin } from "../grid/pluginSystem";

export type QueryScope = "auto" | "fresh" | "continue";

export type QueryHistoryItem = {
  id: string;
  prompt: string;
  provider: AIProviderName;
  scope: QueryScope;
  rawResponse: string;
  commands: GridCommand[];
  chart: ChartIntent | null;
  timestamp: string;
  errors: string[];
};

export type AIQueryPluginResult = {
  commands: GridCommand[];
  chart: ChartIntent | null;
  insightHint: string | null;
  errors: string[];
  historyItem: QueryHistoryItem;
};

export type AIQueryPluginOptions = {
  schema: GridSchemaColumn[];
  providerManager?: ProviderManager;
  executeCommands: (
    commands: GridCommandBatch,
    context?: { chart: ChartIntent | null; insightHint: string | null },
  ) => void;
  getCurrentCommands?: () => GridCommandBatch;
  maxHistory?: number;
};

export type AIQueryGridPluginOptions = {
  schema?: GridSchemaColumn[];
  providerManager?: ProviderManager;
  maxHistory?: number;
  onExecute?: AIQueryPluginOptions["executeCommands"];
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
          chart: item.chart,
        }),
      },
    ];
  });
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
  const maxHistory = options.maxHistory ?? 12;

  const runPrompt = async (
    prompt: string,
    provider?: AIProviderName,
    scope: QueryScope = "auto",
  ): Promise<AIQueryPluginResult> => {
    const selectedProvider = provider ?? manager.getActiveProvider();
    const shouldContinue = resolveContinuationFromScope(scope, prompt);
    const buildInput: BuildQueryRequestInput = {
      prompt,
      schema: options.schema,
      history: shouldContinue ? historyToConversation(history) : [],
    };

    const request = buildAIQueryRequest(buildInput);
    const rawResponse = await manager.complete(request, selectedProvider);
    const translated = translateAIResponse(rawResponse, options.schema);

    const previousCommands = options.getCurrentCommands?.() ?? [];
    const mergedCommands = shouldContinue
      ? mergeFollowUpCommands(previousCommands, translated.commands)
      : translated.commands;

    const noExecutableCommands = translated.commands.length === 0;

    let commands = mergedCommands;

    if (noExecutableCommands) {
      const hasError = translated.errors.some((error) =>
        error.toLowerCase().includes("no executable commands"),
      );
      if (!hasError) {
        translated.errors.push("AI returned no executable commands.");
      }

      // Avoid clearing the grid when a fresh prompt yields no commands.
      commands = shouldContinue ? mergedCommands : previousCommands;
    } else {
      options.executeCommands(commands, {
        chart: translated.chart,
        insightHint: translated.insightHint,
      });
    }

    const historyItem: QueryHistoryItem = {
      id: createId(),
      prompt,
      provider: selectedProvider,
      scope,
      rawResponse,
      commands,
      chart: translated.chart,
      timestamp: new Date().toISOString(),
      errors: translated.errors,
    };

    history.push(historyItem);
    if (history.length > maxHistory) {
      history.shift();
    }

    return {
      commands,
      chart: translated.chart,
      insightHint: translated.insightHint,
      errors: translated.errors,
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
    },
  };
};

export const aiQueryPlugin = (
  options: AIQueryGridPluginOptions = {},
): GridPlugin => {
  return {
    name: "aiQueryPlugin",
    install: (grid) => {
      const api = createAIQueryPlugin({
        schema: options.schema ?? grid.getSchema(),
        providerManager: options.providerManager,
        maxHistory: options.maxHistory,
        executeCommands: (commands, context) => {
          if (options.onExecute) {
            options.onExecute(commands, context);
            return;
          }
          grid.execute(commands, "replace");
        },
        getCurrentCommands: () => grid.getCommands(),
      });

      grid.setFeature<AIQueryPlugin>("aiQueryPlugin", api);
    },
  };
};
