import type { AdvancedTableProps as RGGridProps } from "../components/advancedTable";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AIProvider } from "../ai/providers";
import type {
  AIGridError,
  GridIntent,
  HistoryEntry,
  InsightsResponse,
  IntentFilter,
  IntentSort,
  PromptContextMode,
  RuleSuggestionsResponse,
} from "../ai/types";

type AnyRow = Record<string, unknown>;

export type AIResolvedState = {
  intentProps: Partial<RGGridProps<AnyRow>>;
  groupByField: string | null;
  sort: IntentSort | null;
  filter: IntentFilter | null;
  columnOrder: string[] | null;
};

interface AIGridState extends AIResolvedState {
  history: HistoryEntry[];
  pendingIntent: GridIntent | null;
  pendingResolved: AIResolvedState | null;
  contextMode: PromptContextMode;
  insights: InsightsResponse | null;
  insightsLoading: boolean;
  ruleSuggestions: RuleSuggestionsResponse | null;
  ruleSuggestionsLoading: boolean;
  appliedRuleIds: Set<string>;
  isLoading: boolean;
  error: AIGridError | null;
  lastSuccessfulPrompt: string | null;
  lastFailedPrompt: string | null;

  applyIntent: (
    intent: GridIntent,
    resolved: AIResolvedState,
    label: string,
  ) => void;
  setPendingIntent: (intent: GridIntent, resolved: AIResolvedState) => void;
  confirmPending: () => void;
  rejectPending: () => void;
  undo: () => void;
  reset: () => void;

  setContextMode: (mode: PromptContextMode) => void;

  setInsights: (insights: InsightsResponse | null) => void;
  setInsightsLoading: (value: boolean) => void;

  setRuleSuggestions: (suggestions: RuleSuggestionsResponse | null) => void;
  setRuleSuggestionsLoading: (value: boolean) => void;
  applyRuleSuggestion: (id: string, resolved: AIResolvedState) => void;

  setLoading: (value: boolean) => void;
  setError: (error: AIGridError | null) => void;
  setLastPrompt: (prompt: string, succeeded: boolean) => void;

  provider: AIProvider;
  model: string;
  setProvider: (provider: AIProvider, model: string) => void;
}

const cloneResolved = (state: AIResolvedState): AIResolvedState => ({
  intentProps: { ...state.intentProps },
  groupByField: state.groupByField,
  sort: state.sort ? { ...state.sort } : null,
  filter: state.filter ? { ...state.filter } : null,
  columnOrder: state.columnOrder ? [...state.columnOrder] : null,
});

const snapshot = (state: AIGridState, label: string): HistoryEntry => {
  const resolved = cloneResolved({
    intentProps: state.intentProps,
    groupByField: state.groupByField,
    sort: state.sort,
    filter: state.filter,
    columnOrder: state.columnOrder,
  });
  return {
    intentProps: resolved.intentProps as Record<string, unknown>,
    groupByField: resolved.groupByField,
    sort: resolved.sort,
    filter: resolved.filter,
    columnOrder: resolved.columnOrder,
    label,
    timestamp: Date.now(),
  };
};

const EMPTY_RESOLVED: AIResolvedState = {
  intentProps: {},
  groupByField: null,
  sort: null,
  filter: null,
  columnOrder: null,
};

export const useAIGridStore = create<AIGridState>()(
  persist(
    (set, get) => ({
      ...EMPTY_RESOLVED,
      history: [],
      pendingIntent: null,
      pendingResolved: null,
      contextMode: "additive",
      insights: null,
      insightsLoading: false,
      ruleSuggestions: null,
      ruleSuggestionsLoading: false,
      appliedRuleIds: new Set<string>(),
      isLoading: false,
      error: null,
      lastSuccessfulPrompt: null,
      lastFailedPrompt: null,
      provider: "",
      model: "",

      applyIntent: (intent, resolved, label) => {
        const state = get();
        set({
          ...cloneResolved(resolved),
          history: [...state.history, snapshot(state, label || intent.intent)],
          pendingIntent: null,
          pendingResolved: null,
          error: null,
        });
      },

      setPendingIntent: (intent, resolved) =>
        set({
          pendingIntent: intent,
          pendingResolved: cloneResolved(resolved),
        }),

      confirmPending: () => {
        const state = get();
        if (!state.pendingResolved) return;
        set({
          ...cloneResolved(state.pendingResolved),
          history: [
            ...state.history,
            snapshot(state, state.pendingIntent?.intent ?? "confirmed"),
          ],
          pendingIntent: null,
          pendingResolved: null,
          error: null,
        });
      },

      rejectPending: () => set({ pendingIntent: null, pendingResolved: null }),

      undo: () => {
        const state = get();
        const { history } = state;
        if (!history.length) return;
        const previous = history[history.length - 1];
        const nextAppliedRuleIds = new Set(state.appliedRuleIds);
        const suggestionPrefix = "applied suggested rule: ";
        if (previous.label.startsWith(suggestionPrefix)) {
          const suggestionId = previous.label.slice(suggestionPrefix.length);
          nextAppliedRuleIds.delete(suggestionId);
        }
        set({
          ...cloneResolved(previous),
          history: history.slice(0, -1),
          pendingIntent: null,
          pendingResolved: null,
          appliedRuleIds: nextAppliedRuleIds,
          error: null,
        });
      },

      reset: () =>
        set({
          ...EMPTY_RESOLVED,
          history: [],
          pendingIntent: null,
          pendingResolved: null,
          insights: null,
          ruleSuggestions: null,
          appliedRuleIds: new Set<string>(),
          error: null,
          lastSuccessfulPrompt: null,
          lastFailedPrompt: null,
        }),

      setContextMode: (mode) => set({ contextMode: mode }),

      setInsights: (insights) => set({ insights }),
      setInsightsLoading: (value) => set({ insightsLoading: value }),

      setRuleSuggestions: (ruleSuggestions) => set({ ruleSuggestions }),
      setRuleSuggestionsLoading: (value) =>
        set({ ruleSuggestionsLoading: value }),
      applyRuleSuggestion: (id, resolved) => {
        const state = get();
        set({
          ...cloneResolved(resolved),
          history: [...state.history, snapshot(state, `applied suggested rule: ${id}`)],
          appliedRuleIds: new Set([...state.appliedRuleIds, id]),
          error: null,
        });
      },

      setLoading: (value) => set({ isLoading: value }),
      setError: (error) => set({ error }),
      setLastPrompt: (prompt, succeeded) =>
        set(
          succeeded
            ? { lastSuccessfulPrompt: prompt, lastFailedPrompt: null }
            : { lastFailedPrompt: prompt },
        ),

      setProvider: (provider, model) => set({ provider, model }),
    }),
    {
      name: "ai-grid-store",
      storage: createJSONStorage(() =>
        typeof window === "undefined"
          ? {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            }
          : window.sessionStorage,
      ),
      partialize: (state) => ({
        provider: state.provider,
        model: state.model,
        contextMode: state.contextMode,
      }),
    },
  ),
);
