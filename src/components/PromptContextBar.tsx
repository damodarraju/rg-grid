import React from "react";
import { useAIGridStore } from "../store/aiGridStore";
import type { PromptContextMode } from "../ai/types";

export function PromptContextBar() {
  const contextMode = useAIGridStore((state) => state.contextMode);
  const setContextMode = useAIGridStore((state) => state.setContextMode);
  const history = useAIGridStore((state) => state.history);

  if (history.length === 0) return null;

  const lastLabel = history[history.length - 1]?.label;

  return (
    <div className="mb-2 flex items-center gap-3 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
      <span className="shrink-0 font-medium text-slate-500">
        Next prompt runs:
      </span>

      <div className="flex items-center gap-1 rounded-sm border border-slate-300 bg-white p-0.5">
        {(["additive", "fresh"] as PromptContextMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setContextMode(mode)}
            className={[
              "rounded-sm px-2.5 py-1.5 text-xs font-semibold transition-colors",
              contextMode === mode
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100",
            ].join(" ")}
          >
            {mode === "additive" ? "On current state" : "On fresh data"}
          </button>
        ))}
      </div>

      {contextMode === "additive" && lastLabel && (
        <span className="min-w-0 truncate text-slate-500">
          continuing from:{" "}
          <em className="not-italic font-medium text-slate-700">
            {lastLabel}
          </em>
        </span>
      )}

      {contextMode === "fresh" && (
        <span className="font-medium text-amber-700">
          current grid state will be cleared before applying
        </span>
      )}
    </div>
  );
}
