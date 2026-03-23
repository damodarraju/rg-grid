export type AIProvider = string;

export type ProviderKind = "anthropic" | "openai-compatible";

export interface ProviderConfig {
  id: AIProvider;
  label: string;
  kind: ProviderKind;
  models: string[];
  defaultModel: string;
  endpoint: string;
  apiKeyEnvVar: string;
}

export interface ProviderPublicConfig {
  id: AIProvider;
  label: string;
  models: string[];
  defaultModel: string;
}

export interface ProviderRegistry {
  providers: ProviderConfig[];
  defaultProvider: AIProvider;
}

const BUILTIN_PROVIDER_PLUGINS: ProviderConfig[] = [
  {
    id: "claude",
    label: "Claude",
    kind: "anthropic",
    models: ["claude-sonnet-4-20250514", "claude-haiku-4-5-20251001"],
    defaultModel: "claude-sonnet-4-20250514",
    endpoint: "https://api.anthropic.com/v1/messages",
    apiKeyEnvVar: "ANTHROPIC_API_KEY",
  },
  {
    id: "gpt",
    label: "GPT-4o",
    kind: "openai-compatible",
    models: ["gpt-4o", "gpt-4o-mini"],
    defaultModel: "gpt-4o",
    endpoint: "https://api.openai.com/v1/chat/completions",
    apiKeyEnvVar: "OPENAI_API_KEY",
  },
  {
    id: "groq",
    label: "Groq",
    kind: "openai-compatible",
    models: [
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
      "mixtral-8x7b-32768",
    ],
    defaultModel: "llama-3.3-70b-versatile",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    apiKeyEnvVar: "GROQ_API_KEY",
  },
];

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isProviderKind = (value: unknown): value is ProviderKind =>
  value === "anthropic" || value === "openai-compatible";

const normalizeModels = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const models: string[] = [];
  value.forEach((entry) => {
    if (!isNonEmptyString(entry)) return;
    const model = entry.trim();
    if (seen.has(model)) return;
    seen.add(model);
    models.push(model);
  });
  return models;
};

const sanitizeProvider = (value: unknown): ProviderConfig | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;

  if (
    !isNonEmptyString(record.id) ||
    !isNonEmptyString(record.label) ||
    !isProviderKind(record.kind) ||
    !isNonEmptyString(record.endpoint) ||
    !isNonEmptyString(record.apiKeyEnvVar)
  ) {
    return null;
  }

  const models = normalizeModels(record.models);
  if (!models.length) return null;

  const requestedDefault = isNonEmptyString(record.defaultModel)
    ? record.defaultModel.trim()
    : "";
  const defaultModel = models.includes(requestedDefault)
    ? requestedDefault
    : models[0];

  return {
    id: record.id.trim(),
    label: record.label.trim(),
    kind: record.kind,
    models,
    defaultModel,
    endpoint: record.endpoint.trim(),
    apiKeyEnvVar: record.apiKeyEnvVar.trim(),
  };
};

const parseProvidersFromEnv = (
  rawValue: string | undefined,
): ProviderConfig[] | null => {
  if (!rawValue || !rawValue.trim()) return null;
  try {
    const parsed = JSON.parse(rawValue) as unknown;
    if (!Array.isArray(parsed)) return null;
    const seen = new Set<string>();
    const providers: ProviderConfig[] = [];
    parsed.forEach((entry) => {
      const provider = sanitizeProvider(entry);
      if (!provider) return;
      if (seen.has(provider.id)) return;
      seen.add(provider.id);
      providers.push(provider);
    });
    return providers.length ? providers : null;
  } catch {
    return null;
  }
};

export function resolveProviderRegistry(
  env: Record<string, string | undefined> = process.env,
): ProviderRegistry {
  const fromEnv = parseProvidersFromEnv(env.AI_GRID_PROVIDER_PLUGINS);
  const providers = (fromEnv ?? BUILTIN_PROVIDER_PLUGINS).map((provider) => ({
    ...provider,
    models: [...provider.models],
  }));

  const requestedDefault = isNonEmptyString(env.AI_GRID_DEFAULT_PROVIDER)
    ? env.AI_GRID_DEFAULT_PROVIDER.trim()
    : "";

  const defaultProvider = providers.some(
    (provider) => provider.id === requestedDefault,
  )
    ? requestedDefault
    : providers[0]?.id ?? "";

  return {
    providers,
    defaultProvider,
  };
}

export function findProviderConfig(
  registry: ProviderRegistry,
  providerId: string,
): ProviderConfig | null {
  return (
    registry.providers.find((provider) => provider.id === providerId) ?? null
  );
}

export function toPublicProviderConfig(
  provider: ProviderConfig,
): ProviderPublicConfig {
  return {
    id: provider.id,
    label: provider.label,
    models: [...provider.models],
    defaultModel: provider.defaultModel,
  };
}

export function toPublicProviderRegistry(registry: ProviderRegistry): {
  providers: ProviderPublicConfig[];
  defaultProvider: AIProvider;
} {
  return {
    providers: registry.providers.map(toPublicProviderConfig),
    defaultProvider: registry.defaultProvider,
  };
}
