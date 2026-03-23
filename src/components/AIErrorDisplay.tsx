import React from "react";
import { useAIGridStore } from "../store/aiGridStore";

interface AIErrorDisplayProps {
  onRetry?: () => void;
}

export function AIErrorDisplay({ onRetry }: AIErrorDisplayProps) {
  const error = useAIGridStore((state) => state.error);
  const setError = useAIGridStore((state) => state.setError);
  const lastFailedPrompt = useAIGridStore((state) => state.lastFailedPrompt);

  if (!error) return null;

  const isLowConfidence = error.code === "LOW_CONFIDENCE";

  return (
    <div
      className={[
        "mb-2 flex items-start gap-3 rounded-sm border px-3 py-2.5 text-sm",
        isLowConfidence
          ? "border-amber-300 bg-amber-50"
          : "border-rose-300 bg-rose-50",
      ].join(" ")}
    >
      <div className="min-w-0 flex-1">
        <p
          className={[
            "font-semibold",
            isLowConfidence
              ? "text-amber-900"
              : "text-rose-900",
          ].join(" ")}
        >
          {error.message}
        </p>
        {lastFailedPrompt && (
          <p className="mt-0.5 text-xs text-slate-600">
            Prompt: &quot;{lastFailedPrompt}&quot;
          </p>
        )}
      </div>
      <div className="shrink-0 flex items-center gap-2">
        {error.retryable && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={[
              "rounded-sm border px-2.5 py-1.5 text-xs font-semibold transition-colors",
              isLowConfidence
                ? "border-amber-500 bg-white text-amber-800 hover:bg-amber-100"
                : "border-rose-500 bg-white text-rose-800 hover:bg-rose-100",
            ].join(" ")}
          >
            Retry
          </button>
        )}
        <button
          type="button"
          onClick={() => setError(null)}
          className="rounded-sm px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-800"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
