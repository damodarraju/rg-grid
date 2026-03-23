import React, { useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import {
  AIProviderSelector,
  type AIProviderSelectorProps,
} from "./AIProviderSelector";
import { AIErrorDisplay } from "./AIErrorDisplay";
import { useAIGridStore } from "../store/aiGridStore";

export interface AICommandBarProps {
  onSubmit: (prompt: string) => void | Promise<void>;
  onRetry?: () => void;
  placeholder?: string;
  submitButtonLabel?: string;
  loadingSubmitButtonLabel?: string;
  showUndoButton?: boolean;
  showResetButton?: boolean;
  showRetryButton?: boolean;
  showProviderSelector?: boolean;
  showErrorDisplay?: boolean;
  helperText?: string;
  submitHintText?: string;
  providerSelectorProps?: AIProviderSelectorProps;
}

export function AICommandBar({
  onSubmit,
  onRetry,
  placeholder = `Try "group by <column>", "sort by <column> descending", or "suggest rules"`,
  submitButtonLabel = "Search",
  loadingSubmitButtonLabel = "Searching...",
  showUndoButton = true,
  showResetButton = true,
  showRetryButton = true,
  showProviderSelector = true,
  showErrorDisplay = true,
  helperText = "Natural language commands are mapped to RGGrid props.",
  submitHintText = "Press Enter to submit",
  providerSelectorProps,
}: AICommandBarProps) {
  const [value, setValue] = useState("");
  const isLoading = useAIGridStore((state) => state.isLoading);
  const undo = useAIGridStore((state) => state.undo);
  const reset = useAIGridStore((state) => state.reset);
  const history = useAIGridStore((state) => state.history);
  const lastFailedPrompt = useAIGridStore((state) => state.lastFailedPrompt);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || isLoading) return;
    void onSubmit(trimmed);
    setValue("");
  };

  return (
    <div className="mb-3 space-y-2 rounded-sm border border-slate-200 bg-white p-3">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <input
            type="text"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={placeholder}
            disabled={isLoading}
            className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-0 transition focus:border-slate-500 focus:shadow-[0_0_0_3px_rgba(148,163,184,0.2)] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className="inline-flex items-center gap-1.5 rounded-sm bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Search size={14} />
          {isLoading ? loadingSubmitButtonLabel : submitButtonLabel}
        </button>

        {showUndoButton && history.length > 0 && (
          <button
            type="button"
            onClick={undo}
            className="rounded-sm border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Undo
          </button>
        )}

        {showResetButton && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-sm border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw size={14} />
            Reset
          </button>
        )}

        {showRetryButton && lastFailedPrompt && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            Retry
          </button>
        )}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <p>{helperText}</p>
        <p>{submitHintText}</p>
      </div>

      {showProviderSelector && <AIProviderSelector {...providerSelectorProps} />}
      {showErrorDisplay && <AIErrorDisplay onRetry={onRetry} />}
    </div>
  );
}
