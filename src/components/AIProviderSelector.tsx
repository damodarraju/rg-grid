import React, { useEffect, useMemo, useState } from "react";
import {
  fetchAvailableProviders,
  type AvailableProvider,
} from "../ai/client";
import type { AIProvider } from "../ai/providers";
import { useAIGridStore } from "../store/aiGridStore";

export interface AIProviderSelectorProps {
  providersEndpoint?: string;
  emptyStateMessage?: string;
}

export function AIProviderSelector({
  providersEndpoint = "/api/ai/providers",
  emptyStateMessage = "No AI providers configured. Set AI_GRID_PROVIDER_PLUGINS in env.",
}: AIProviderSelectorProps) {
  const provider = useAIGridStore((state) => state.provider);
  const model = useAIGridStore((state) => state.model);
  const setProvider = useAIGridStore((state) => state.setProvider);

  const [providers, setProviders] = useState<AvailableProvider[]>([]);
  const [defaultProvider, setDefaultProvider] = useState<AIProvider>("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const response = await fetchAvailableProviders(providersEndpoint);
        if (!mounted) return;
        setProviders(response.providers);
        setDefaultProvider(response.defaultProvider);
      } catch (error) {
        if (!mounted) return;
        setProviders([]);
        setDefaultProvider("");
        setLoadError(
          error instanceof Error
            ? error.message
            : "Could not load provider settings.",
        );
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void load();
    return () => {
      mounted = false;
    };
  }, [providersEndpoint]);

  const activeProvider = useMemo(
    () =>
      providers.find((entry) => entry.id === provider) ??
      providers.find((entry) => entry.id === defaultProvider) ??
      providers[0],
    [defaultProvider, provider, providers],
  );

  useEffect(() => {
    if (!activeProvider) return;
    const resolvedModel = activeProvider.models.includes(model)
      ? model
      : activeProvider.defaultModel;
    if (provider !== activeProvider.id || model !== resolvedModel) {
      setProvider(activeProvider.id, resolvedModel);
    }
  }, [activeProvider, model, provider, setProvider]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-sm border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500">
        <span className="inline-flex h-2 w-2 animate-pulse rounded-sm bg-slate-500" />
        Loading AI providers...
      </div>
    );
  }

  if (!providers.length) {
    return (
      <p className="rounded-sm border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-700">
        {loadError ?? emptyStateMessage}
      </p>
    );
  }

  if (!activeProvider) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-sm border border-slate-300 bg-white p-1">
        {providers.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setProvider(entry.id, entry.defaultModel)}
            className={[
              "rounded-sm px-2.5 py-1.5 text-xs font-semibold transition-colors",
              provider === entry.id
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100",
            ].join(" ")}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <select
        value={activeProvider.models.includes(model) ? model : activeProvider.defaultModel}
        onChange={(event) => setProvider(activeProvider.id, event.target.value)}
        className="rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none transition focus:border-slate-500 focus:shadow-[0_0_0_3px_rgba(148,163,184,0.2)]"
      >
        {activeProvider.models.map((providerModel) => (
          <option key={providerModel} value={providerModel}>
            {providerModel}
          </option>
        ))}
      </select>

      <span className="rounded-sm bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
        Provider & model selection persists for this session
      </span>
    </div>
  );
}
