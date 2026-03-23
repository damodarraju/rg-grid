import React from "react";
import { useAIGridStore } from "../store/aiGridStore";

interface AIActionBadgeProps {
  onConfirm: () => void;
}

export function AIActionBadge({ onConfirm }: AIActionBadgeProps) {
  const pendingIntent = useAIGridStore((state) => state.pendingIntent);
  const rejectPending = useAIGridStore((state) => state.rejectPending);

  if (!pendingIntent) return null;

  return (
    <div className="mb-2 flex items-center gap-3 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm">
      <span className="rounded-sm bg-amber-600 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
        Review
      </span>
      <span className="flex-1 text-amber-900">
        Low confidence interpretation: <em>{pendingIntent.intent}</em>
      </span>
      <button
        type="button"
        onClick={onConfirm}
        className="rounded-sm bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-800"
      >
        Apply Anyway
      </button>
      <button
        type="button"
        onClick={rejectPending}
        className="rounded-sm border border-amber-400 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
      >
        Dismiss
      </button>
    </div>
  );
}
