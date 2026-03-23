import React from "react";
import { useAIGridStore } from "../store/aiGridStore";

interface RuleSuggestionsPanelProps {
  onApply: (id: string) => void;
}

const ACTION_STYLES = {
  error:
    "text-rose-800 bg-rose-50 border-rose-200",
  warn: "text-amber-800 bg-amber-50 border-amber-200",
  info: "text-sky-800 bg-sky-50 border-sky-200",
};

export function RuleSuggestionsPanel({ onApply }: RuleSuggestionsPanelProps) {
  const suggestions = useAIGridStore((state) => state.ruleSuggestions);
  const loading = useAIGridStore((state) => state.ruleSuggestionsLoading);
  const appliedIds = useAIGridStore((state) => state.appliedRuleIds);
  const setRuleSuggestions = useAIGridStore((state) => state.setRuleSuggestions);

  if (!loading && !suggestions) return null;

  return (
    <div className="mb-2 overflow-hidden rounded-sm border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">
            Suggested Rules
          </span>
          {loading && (
            <span className="animate-pulse text-xs font-medium text-slate-500">Generating...</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setRuleSuggestions(null)}
          className="rounded-sm px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          Dismiss
        </button>
      </div>

      {!loading && suggestions && (
        <div className="max-h-[22rem] overflow-y-auto p-4">
          <p className="mb-3 text-xs text-slate-600">
            Based on your data patterns. Click Apply to add a rule to the grid.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.suggestions.map((suggestion) => {
              const applied = appliedIds.has(suggestion.id);
              return (
                <div
                  key={suggestion.id}
                  className={`rounded-sm border p-3 transition-opacity ${ACTION_STYLES[suggestion.rule.action]} ${applied ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {suggestion.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs opacity-85">
                        {suggestion.rationale}
                      </p>
                      <p className="mt-1 inline-flex rounded-sm bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium opacity-80">
                        {suggestion.rule.column} {suggestion.rule.condition}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={applied}
                      onClick={() => onApply(suggestion.id)}
                      className="shrink-0 rounded-sm border bg-white px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-slate-50 disabled:cursor-default"
                      style={{ borderColor: "currentColor" }}
                    >
                      {applied ? "✓" : "Apply"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse rounded-sm border border-slate-200 bg-white p-3"
            >
              <div className="mb-2 h-4 w-2/3 rounded-sm bg-slate-200" />
              <div className="mb-1 h-3 w-full rounded-sm bg-slate-200" />
              <div className="h-3 w-3/4 rounded-sm bg-slate-200" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
