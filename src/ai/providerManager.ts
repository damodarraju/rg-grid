import type { GridSchemaColumn } from "../grid/columnManager";

export type AIProviderName = "openai" | "groq" | "gemini" | "huggingface";

export type ConversationRole = "user" | "assistant";

export type ConversationMessage = {
  role: ConversationRole;
  content: string;
};

export type AIQueryRequest = {
  systemPrompt: string;
  userPrompt: string;
  schema: GridSchemaColumn[];
  history?: ConversationMessage[];
};

export type AIProvider = {
  name: AIProviderName;
  complete: (request: AIQueryRequest) => Promise<string>;
};

export type ProviderManagerOptions = {
  providers?: AIProvider[];
  activeProvider?: AIProviderName;
};

export const createHttpProvider = (
  provider: AIProviderName,
  endpoint = "/api/ai-complete",
  fetchImpl: typeof fetch = fetch,
): AIProvider => {
  return {
    name: provider,
    complete: async (request) => {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          provider,
          request: {
            systemPrompt: request.systemPrompt,
            userPrompt: request.userPrompt,
            schema: {
              columns: request.schema.map((column) => ({
                key: column.name,
                type: column.type,
              })),
            },
          },
        }),
      });

      if (!response.ok) {
        const payload = await response.text();
        throw new Error(
          `AI provider request failed (${response.status}): ${payload.slice(0, 200)}`,
        );
      }

      const payload = (await response.json()) as {
        content?: unknown;
        error?: string;
      };

      if (payload.error) {
        throw new Error(payload.error);
      }

      if (typeof payload.content === "string") {
        return payload.content;
      }

      return JSON.stringify(payload.content ?? {});
    },
  };
};

export class ProviderManager {
  private providers: Map<AIProviderName, AIProvider>;

  private activeProvider: AIProviderName;

  constructor(options: ProviderManagerOptions = {}) {
    this.providers = new Map<AIProviderName, AIProvider>();

    options.providers?.forEach((provider) => {
      this.providers.set(provider.name, provider);
    });

    this.activeProvider = options.activeProvider ?? "openai";
  }

  register(provider: AIProvider): void {
    this.providers.set(provider.name, provider);
  }

  setActiveProvider(provider: AIProviderName): void {
    this.activeProvider = provider;
  }

  getActiveProvider(): AIProviderName {
    return this.activeProvider;
  }

  listProviders(): AIProviderName[] {
    return Array.from(this.providers.keys());
  }

  async complete(
    request: AIQueryRequest,
    providerOverride?: AIProviderName,
  ): Promise<string> {
    const providerName = providerOverride ?? this.activeProvider;
    const provider = this.providers.get(providerName);
    if (!provider) {
      throw new Error(`AI provider not registered: ${providerName}`);
    }

    return provider.complete(request);
  }
}

export const createDefaultProviderManager = (
  endpoint = "/api/ai-complete",
): ProviderManager => {
  return new ProviderManager({
    providers: [
      createHttpProvider("openai", endpoint),
      createHttpProvider("groq", endpoint),
      createHttpProvider("gemini", endpoint),
      createHttpProvider("huggingface", endpoint),
    ],
    activeProvider: "openai",
  });
};
