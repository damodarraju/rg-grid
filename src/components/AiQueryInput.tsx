import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { AIProviderName } from "../ai/providerManager";

export type QueryMode = "nlq" | "ai";
export type PromptScope = "auto" | "fresh" | "continue";

export type QueryHistoryEntry = {
  id: string;
  prompt: string;
  mode: QueryMode;
  scope?: PromptScope;
  provider?: AIProviderName;
  timestamp: string;
};

export type AiQueryInputProps = {
  loading?: boolean;
  defaultMode?: QueryMode;
  availableModes?: QueryMode[];
  defaultScope?: PromptScope;
  provider?: AIProviderName;
  providers?: AIProviderName[];
  placeholder?: string;
  history?: QueryHistoryEntry[];
  suggestions?: string[];
  onSubmit: (payload: {
    prompt: string;
    mode: QueryMode;
    scope: PromptScope;
    provider: AIProviderName;
  }) => Promise<void> | void;
  onSettingsChange?: (payload: {
    mode: QueryMode;
    scope: PromptScope;
    provider: AIProviderName;
  }) => void;
};

const DEFAULT_PROVIDERS: AIProviderName[] = [
  "openai",
  "groq",
  "gemini",
  "huggingface",
];

export const AiQueryInput: React.FC<AiQueryInputProps> = ({
  loading = false,
  defaultMode = "nlq",
  availableModes = ["nlq", "ai"],
  defaultScope = "auto",
  provider = "openai",
  providers = DEFAULT_PROVIDERS,
  placeholder = "Ask the grid: Top 10 customers by revenue",
  history = [],
  suggestions = [],
  onSubmit,
  onSettingsChange,
}) => {
  const resolvedModes = useMemo<QueryMode[]>(() => {
    const fallback: QueryMode[] = ["nlq", "ai"];
    const source = availableModes.length > 0 ? availableModes : fallback;
    const deduped = Array.from(new Set(source));
    const valid = deduped.filter(
      (mode): mode is QueryMode => mode === "nlq" || mode === "ai",
    );
    return valid.length > 0 ? valid : fallback;
  }, [availableModes]);

  const resolveMode = useCallback((preferred: QueryMode): QueryMode => {
    if (resolvedModes.includes(preferred)) return preferred;
    return resolvedModes[0];
  }, [resolvedModes]);

  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<QueryMode>(resolveMode(defaultMode));
  const [scope, setScope] = useState<PromptScope>(defaultScope);
  const [activeProvider, setActiveProvider] = useState<AIProviderName>(provider);

  useEffect(() => {
    setMode(resolveMode(defaultMode));
  }, [defaultMode, resolveMode]);

  useEffect(() => {
    setScope(defaultScope);
  }, [defaultScope]);

  useEffect(() => {
    setActiveProvider(provider);
  }, [provider]);

  useEffect(() => {
    onSettingsChange?.({
      mode,
      scope,
      provider: activeProvider,
    });
  }, [activeProvider, mode, onSettingsChange, scope]);

  const canSubmit = prompt.trim().length > 0 && !loading;
  const canChooseMode = resolvedModes.length > 1;
  const aiModeEnabled = resolvedModes.includes("ai");

  const recentPrompts = useMemo(() => history.slice(-4).reverse(), [history]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = prompt.trim();
    if (!value) return;

    await onSubmit({
      prompt: value,
      mode,
      scope,
      provider: activeProvider,
    });

    setPrompt("");
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <form className="space-y-3" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value as QueryMode)}
            disabled={!canChooseMode}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            {resolvedModes.includes("nlq") ? (
              <option value="nlq">NLQ (deterministic)</option>
            ) : null}
            {resolvedModes.includes("ai") ? (
              <option value="ai">AI Query Engine</option>
            ) : null}
          </select>

          <select
            value={activeProvider}
            onChange={(event) => setActiveProvider(event.target.value as AIProviderName)}
            disabled={mode === "nlq" || !aiModeEnabled}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            {providers.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            value={scope}
            onChange={(event) => setScope(event.target.value as PromptScope)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            title="Choose whether this prompt starts from full table data or continues current results"
          >
            <option value="auto">Scope: Auto</option>
            <option value="fresh">Scope: New from full table</option>
            <option value="continue">Scope: Continue current result</option>
          </select>

          <input
            type="text"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={placeholder}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {loading ? "Running..." : "Run"}
          </button>
        </div>
      </form>

      <div className="mt-2 text-xs text-slate-500">
        {scope === "fresh"
          ? "This prompt starts from the full dataset and ignores previous prompt context."
          : scope === "continue"
            ? "This prompt continues from the current result and keeps prior query context."
            : "Auto mode infers continuation for follow-ups like 'only for Q3'."}
      </div>

      {suggestions.length > 0 ? (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Prompt ideas
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPrompt(item)}
                className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700 transition hover:bg-blue-100"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {recentPrompts.length > 0 ? (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Query history
          </div>
          <div className="flex flex-wrap gap-2">
            {recentPrompts.map((item) => (
              <span
                key={item.id}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                title={`${item.mode.toUpperCase()} • ${(item.scope ?? "auto").toUpperCase()} • ${new Date(item.timestamp).toLocaleString()}`}
              >
                {item.prompt}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default AiQueryInput;
