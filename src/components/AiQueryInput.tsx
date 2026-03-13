import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { AIProviderName } from "../ai/providerManager";

export type QueryMode = "search" | "ai";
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
  /** Restrict the toggle modes shown in the unified query bar. Default: ["search","ai"] */
  modes?: QueryMode[];
  defaultMode?: QueryMode;
  defaultScope?: PromptScope;
  provider?: AIProviderName;
  providers?: AIProviderName[];
  placeholder?: string;
  history?: QueryHistoryEntry[];
  suggestions?: string[];
  searchDebounceMs?: number;
  showResetButton?: boolean;
  onReset?: () => void;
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
  modes,
  defaultMode = "search",
  defaultScope = "auto",
  provider = "openai",
  providers = DEFAULT_PROVIDERS,
  placeholder = "Ask the grid: group by <dimension> then sum(<metric>)",
  history = [],
  suggestions = [],
  searchDebounceMs = 160,
  showResetButton = true,
  onReset,
  onSubmit,
  onSettingsChange,
}) => {
  const availableModes = useMemo<QueryMode[]>(() => {
    const candidates = Array.isArray(modes) && modes.length > 0 ? modes : ["search", "ai"];
    const seen = new Set<QueryMode>();
    const normalized: QueryMode[] = [];

    candidates.forEach((candidate) => {
      if (candidate !== "search" && candidate !== "ai") return;
      if (seen.has(candidate)) return;
      seen.add(candidate);
      normalized.push(candidate);
    });

    return normalized.length > 0 ? normalized : ["search"];
  }, [modes]);
  const showModeToggle = availableModes.includes("search") && availableModes.includes("ai");

  const [aiPrompt, setAiPrompt] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [mode, setMode] = useState<QueryMode>(() =>
    availableModes.includes(defaultMode) ? defaultMode : availableModes[0],
  );
  const [scope, setScope] = useState<PromptScope>(defaultScope);
  const [activeProvider, setActiveProvider] = useState<AIProviderName>(provider);
  const didMountRef = useRef(false);
  const searchTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const nextMode = availableModes.includes(defaultMode) ? defaultMode : availableModes[0];
    setMode(nextMode);
  }, [availableModes, defaultMode]);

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

  const canSubmit =
    mode === "ai"
      ? aiPrompt.trim().length > 0 && !loading
      : !loading;

  const recentPrompts = useMemo(
    () => history.filter((entry) => entry.mode === "ai").slice(-4).reverse(),
    [history],
  );

  useEffect(() => {
    if (mode !== "search") return;
    if (!didMountRef.current) return;

    if (searchTimeoutRef.current) {
      window.clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = window.setTimeout(() => {
      void onSubmit({
        prompt: searchTerm,
        mode: "search",
        scope,
        provider: activeProvider,
      });
    }, Math.max(0, Math.floor(searchDebounceMs)));

    return () => {
      if (searchTimeoutRef.current) {
        window.clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = null;
      }
    };
  }, [activeProvider, mode, onSubmit, scope, searchDebounceMs, searchTerm]);

  useEffect(() => {
    didMountRef.current = true;
    return () => {
      didMountRef.current = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (searchTimeoutRef.current) {
      window.clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    const value = mode === "ai" ? aiPrompt.trim() : searchTerm;
    if (mode === "ai" && !value) return;

    await onSubmit({
      prompt: value,
      mode,
      scope,
      provider: activeProvider,
    });

    if (mode === "ai") {
      setAiPrompt("");
    }
  };

  const handleReset = () => {
    if (searchTimeoutRef.current) {
      window.clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }

    setAiPrompt("");
    setSearchTerm("");
    const nextMode = availableModes.includes(defaultMode) ? defaultMode : availableModes[0];
    setMode(nextMode);
    setScope(defaultScope);
    setActiveProvider(provider);
    onReset?.();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <form className="space-y-3" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          {showModeToggle ? (
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
              <span
                className={`text-xs font-medium ${mode === "search" ? "text-slate-900" : "text-slate-500"}`}
              >
                Search
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={mode === "ai"}
                onClick={() =>
                  setMode((current) => (current === "ai" ? "search" : "ai"))
                }
                className={`relative h-5 w-9 rounded-full transition ${
                  mode === "ai" ? "bg-blue-600" : "bg-slate-300"
                }`}
                title={mode === "ai" ? "Switch to search" : "Switch to AI"}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                    mode === "ai" ? "left-4" : "left-0.5"
                  }`}
                />
              </button>
              <span
                className={`text-xs font-medium ${mode === "ai" ? "text-slate-900" : "text-slate-500"}`}
              >
                AI
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                {mode === "ai" ? "AI" : "Search"}
              </span>
            </div>
          )}

          {mode === "ai" ? (
            <>
              <select
                value={activeProvider}
                onChange={(event) => setActiveProvider(event.target.value as AIProviderName)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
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
            </>
          ) : null}

          <input
            type="text"
            value={mode === "ai" ? aiPrompt : searchTerm}
            onChange={(event) => {
              const value = event.target.value;
              if (mode === "ai") {
                setAiPrompt(value);
              } else {
                setSearchTerm(value);
              }
            }}
            placeholder={mode === "ai" ? placeholder : "Search rows…"}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {loading ? "Running..." : mode === "ai" ? "Run" : "Search"}
          </button>

          {onReset && showResetButton ? (
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              title="Reset grid to initial state"
            >
              <RotateCcw size={16} aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      </form>

      {mode === "ai" ? (
        <div className="mt-2 text-xs text-slate-500">
          {scope === "fresh"
            ? "This prompt starts from the full dataset and ignores previous prompt context."
            : scope === "continue"
              ? "This prompt continues from the current result and keeps prior query context."
              : "Auto mode infers continuation for follow-ups like 'only for Q3'."}
        </div>
      ) : null}

      {mode === "ai" && suggestions.length > 0 ? (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Prompt ideas
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setAiPrompt(item)}
                className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700 transition hover:bg-blue-100"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "ai" && recentPrompts.length > 0 ? (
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
