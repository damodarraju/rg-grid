import React from "react";

export type AiSuggestionsProps = {
  suggestions: string[];
  title?: string;
  loading?: boolean;
  onSelect: (suggestion: string) => void;
};

export const AiSuggestions: React.FC<AiSuggestionsProps> = ({
  suggestions,
  title = "AI Suggestions",
  loading = false,
  onSelect,
}) => {
  if (!loading && suggestions.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Generating suggestions...</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onSelect(item)}
              className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default AiSuggestions;
