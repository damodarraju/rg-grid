import type { AdvancedTableProps as RGGridProps } from "../components/advancedTable";
import { useCallback } from "react";
import {
  type AIClientEndpoints,
  fetchGridIntent,
  fetchGridInsights,
  fetchRuleSuggestions,
} from "../ai/client";
import { classifyIntent } from "../ai/classifier";
import { buildDataSample } from "../ai/dataSampler";
import {
  AI_COLUMN_ORDER_KEY,
  AI_FILTER_KEY,
  AI_GROUP_BY_FIELD_KEY,
  AI_SORT_KEY,
  intentToProps,
  type AIIntentMarkers,
} from "../ai/intentToProps";
import type { AIGridError, IntentFilter, IntentSort } from "../ai/types";
import { useAIGridStore, type AIResolvedState } from "../store/aiGridStore";

type AnyRow = Record<string, unknown>;

const CONFIDENCE_THRESHOLD = 0.65;

const hasSortValue = (value: unknown): value is IntentSort => {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.key === "string" &&
    (record.direction === "asc" || record.direction === "desc")
  );
};

const hasFilterValue = (value: unknown): value is IntentFilter => {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.column === "string" && typeof record.value === "string";
};

const extractResolvedState = (
  withMarkers: Partial<RGGridProps<AnyRow>> & AIIntentMarkers,
): AIResolvedState => {
  const draft = {
    ...withMarkers,
  } as Partial<RGGridProps<AnyRow>> &
    AIIntentMarkers &
    Record<string, unknown>;

  const rawGroupBy = draft[AI_GROUP_BY_FIELD_KEY];
  const groupByField = typeof rawGroupBy === "string" ? rawGroupBy : null;

  const rawSort = draft[AI_SORT_KEY];
  const sort = hasSortValue(rawSort) ? rawSort : null;

  const rawFilter = draft[AI_FILTER_KEY];
  const filter = hasFilterValue(rawFilter) ? rawFilter : null;

  const rawColumnOrder = draft[AI_COLUMN_ORDER_KEY];
  const columnOrder = Array.isArray(rawColumnOrder)
    ? rawColumnOrder.filter(
        (key): key is string => typeof key === "string" && key.trim().length > 0,
      )
    : null;

  delete draft[AI_GROUP_BY_FIELD_KEY];
  delete draft[AI_SORT_KEY];
  delete draft[AI_FILTER_KEY];
  delete draft[AI_COLUMN_ORDER_KEY];

  return {
    intentProps: draft as Partial<RGGridProps<AnyRow>>,
    groupByField,
    sort,
    filter,
    columnOrder,
  };
};

interface UseAICommandOptions {
  columnNames: string[];
  baseProps: Partial<RGGridProps<AnyRow>>;
  rawData: AnyRow[];
  endpoints?: AIClientEndpoints;
}

export function useAICommand({
  columnNames,
  baseProps,
  rawData,
  endpoints,
}: UseAICommandOptions) {
  const store = useAIGridStore();

  const submit = useCallback(
    async (prompt: string) => {
      if (!prompt.trim()) return;

      if (!columnNames.length) {
        store.setError({
          code: "NO_COLUMNS",
          message: "No column names were provided.",
          retryable: false,
        });
        store.setLastPrompt(prompt, false);
        return;
      }

      const intentType = classifyIntent(prompt);
      const providerParams = {
        provider: store.provider,
        model: store.model,
      };

      if (intentType === "insights" || intentType === "explain") {
        store.setInsightsLoading(true);
        store.setError(null);
        try {
          const sample = buildDataSample(rawData, columnNames);
          const result = await fetchGridInsights(
            columnNames,
            sample,
            providerParams,
            endpoints?.gridInsightsPath,
          );
          store.setInsights(result);
          store.setLastPrompt(prompt, true);
        } catch (error) {
          store.setError(toAIGridError(error));
          store.setLastPrompt(prompt, false);
        } finally {
          store.setInsightsLoading(false);
        }
        return;
      }

      if (intentType === "rule-suggestions") {
        store.setRuleSuggestionsLoading(true);
        store.setError(null);
        try {
          const sample = buildDataSample(rawData, columnNames);
          const result = await fetchRuleSuggestions(
            columnNames,
            sample,
            providerParams,
            endpoints?.gridRuleSuggestionsPath,
          );
          store.setRuleSuggestions(result);
          store.setLastPrompt(prompt, true);
        } catch (error) {
          store.setError(toAIGridError(error));
          store.setLastPrompt(prompt, false);
        } finally {
          store.setRuleSuggestionsLoading(false);
        }
        return;
      }

      store.setLoading(true);
      store.setError(null);

      try {
        const baseIntentProps =
          store.contextMode === "fresh" ? {} : store.intentProps;

        const intent = await fetchGridIntent(
          prompt,
          columnNames,
          providerParams,
          endpoints?.gridCommandPath,
        );

        const hasActions = Boolean(
          intent.tree ||
            intent.rules?.length ||
            intent.sort ||
            intent.filter ||
            intent.workflow ||
            intent.columnOrder?.orderedKeys?.length ||
            intent.clear?.length,
        );

        if (!hasActions && intent.confidence < CONFIDENCE_THRESHOLD) {
          store.setError({
            code: "LOW_CONFIDENCE",
            message: `Couldn't confidently map "${prompt}" to a grid action. Try rephrasing — for example: "group by region", "sort by mrr descending", or "flag churned status as error".`,
            retryable: true,
          });
          store.setLastPrompt(prompt, false);
          return;
        }

        const merged = intentToProps(intent, {
          ...baseProps,
          ...baseIntentProps,
          [AI_GROUP_BY_FIELD_KEY]:
            store.contextMode === "fresh" ? null : store.groupByField,
          [AI_SORT_KEY]: store.contextMode === "fresh" ? null : store.sort,
          [AI_FILTER_KEY]: store.contextMode === "fresh" ? null : store.filter,
          [AI_COLUMN_ORDER_KEY]:
            store.contextMode === "fresh" ? null : store.columnOrder,
        });

        const resolved = extractResolvedState(merged);

        if (intent.confidence >= CONFIDENCE_THRESHOLD) {
          store.applyIntent(intent, resolved, intent.intent);
        } else {
          store.setPendingIntent(intent, resolved);
        }

        store.setLastPrompt(prompt, true);
      } catch (error) {
        store.setError(toAIGridError(error));
        store.setLastPrompt(prompt, false);
      } finally {
        store.setLoading(false);
      }
    },
    [baseProps, columnNames, endpoints, rawData, store],
  );

  const confirmPending = useCallback(() => {
    store.confirmPending();
  }, [store]);

  const applyRuleSuggestion = useCallback(
    (suggestionId: string) => {
      if (store.appliedRuleIds.has(suggestionId)) return;
      const { ruleSuggestions } = store;
      const suggestion = ruleSuggestions?.suggestions.find(
        (entry) => entry.id === suggestionId,
      );
      if (!suggestion) return;

      const existingRules = (
        store.intentProps as { rules?: unknown[] }
      ).rules ?? [];

      const converted = intentToProps(
        {
          intent: `Apply rule suggestion ${suggestionId}`,
          confidence: 1,
          rules: [suggestion.rule],
        },
        {},
      );
      const generatedRule = Array.isArray(converted.rules)
        ? converted.rules[0]
        : undefined;
      if (!generatedRule) return;

      store.applyRuleSuggestion(suggestionId, {
        intentProps: {
          ...store.intentProps,
          rules: [...existingRules, generatedRule],
        } as Partial<RGGridProps<AnyRow>>,
        groupByField: store.groupByField,
        sort: store.sort,
        filter: store.filter,
        columnOrder: store.columnOrder,
      });
    },
    [store],
  );

  return {
    submit,
    confirmPending,
    applyRuleSuggestion,
  };
}

function toAIGridError(error: unknown): AIGridError {
  if (error && typeof error === "object" && "code" in error) {
    return error as AIGridError;
  }
  return {
    code: "NETWORK_ERROR",
    message: "A network error occurred. Check your connection and try again.",
    retryable: true,
  };
}
