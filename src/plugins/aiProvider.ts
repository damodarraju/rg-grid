import type { AIProvider, AIProviderRequest } from "../types/ai";

export type SupportedAIProvider =
  | "openai"
  | "groq"
  | "gemini"
  | "huggingface";

export type OpenAIProviderOptions = {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  organization?: string;
  project?: string;
  fetchImpl?: typeof fetch;
};

export type GroqProviderOptions = {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export type GeminiProviderOptions = {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export type HuggingFaceProviderOptions = {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export type CreateAIProviderFromEnvOptions = {
  provider?: SupportedAIProvider;
  providerEnvVar?: string;
  modelByProvider?: Partial<Record<SupportedAIProvider, string>>;
  fetchImpl?: typeof fetch;
};

type OpenAIChatCompletionChoice = {
  message?: {
    content?: string | Array<{ type?: string; text?: string }>;
  };
};

type OpenAIChatCompletionResponse = {
  choices?: OpenAIChatCompletionChoice[];
};

type GeminiGenerateContentResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const DEFAULT_GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";
const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_HUGGINGFACE_MODEL = "meta-llama/Llama-3.1-8B-Instruct";
const DEFAULT_HUGGINGFACE_BASE_URL = "https://router.huggingface.co/v1";

const SUPPORTED_PROVIDER_SET = new Set<SupportedAIProvider>([
  "openai",
  "groq",
  "gemini",
  "huggingface",
]);

const readEnv = (key: string): string | undefined => {
  if (!key) return undefined;
  if (typeof process === "undefined" || !process?.env) return undefined;
  const raw = process.env[key];
  if (typeof raw !== "string") return undefined;
  const value = raw.trim();
  return value.length > 0 ? value : undefined;
};

const resolveFirstEnv = (keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = readEnv(key);
    if (value) return value;
  }
  return undefined;
};

const resolveProviderName = (value?: string): SupportedAIProvider => {
  const normalized = (value ?? "").trim().toLowerCase();
  if (!normalized) return "openai";
  if (normalized === "hf" || normalized === "hugging-face") {
    return "huggingface";
  }
  if (SUPPORTED_PROVIDER_SET.has(normalized as SupportedAIProvider)) {
    return normalized as SupportedAIProvider;
  }

  throw new Error(
    `Unsupported AI provider "${value}". Use one of: openai, groq, gemini, huggingface.`,
  );
};

const resolveFetchImpl = (fetchImpl?: typeof fetch): typeof fetch => {
  const resolved = fetchImpl ?? globalThis.fetch;
  if (typeof resolved !== "function") {
    throw new Error("Fetch API is not available for AI provider.");
  }
  return resolved;
};

const resolveOpenAIApiKey = (apiKey?: string): string | undefined => {
  if (apiKey) return apiKey;
  return resolveFirstEnv(["NEXT_PUBLIC_OPENAI_API_KEY", "OPENAI_API_KEY"]);
};

const resolveGroqApiKey = (apiKey?: string): string | undefined => {
  if (apiKey) return apiKey;
  return resolveFirstEnv(["NEXT_PUBLIC_GROQ_API_KEY", "GROQ_API_KEY"]);
};

const resolveGeminiApiKey = (apiKey?: string): string | undefined => {
  if (apiKey) return apiKey;
  return resolveFirstEnv(["NEXT_PUBLIC_GEMINI_API_KEY", "GEMINI_API_KEY"]);
};

const resolveHuggingFaceApiKey = (apiKey?: string): string | undefined => {
  if (apiKey) return apiKey;
  return resolveFirstEnv([
    "NEXT_PUBLIC_HUGGINGFACE_API_KEY",
    "HUGGINGFACE_API_KEY",
  ]);
};

const resolveOpenAIStyleMessageContent = (
  response: OpenAIChatCompletionResponse,
): string | null => {
  const content = response.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;

  const text = content
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
  return text.length > 0 ? text : null;
};

const resolveGeminiContent = (
  response: GeminiGenerateContentResponse,
): string | null => {
  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;

  const text = parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
  return text.length > 0 ? text : null;
};

const buildOpenAIRequestHeaders = (
  apiKey: string,
  options: OpenAIProviderOptions,
): HeadersInit => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };

  if (options.organization) {
    headers["OpenAI-Organization"] = options.organization;
  }
  if (options.project) {
    headers["OpenAI-Project"] = options.project;
  }

  return headers;
};

export const openAIProvider = (
  options: OpenAIProviderOptions = {},
): AIProvider => {
  const model = options.model ?? DEFAULT_OPENAI_MODEL;
  const baseUrl = options.baseUrl ?? DEFAULT_OPENAI_BASE_URL;

  return {
    name: "openai",
    complete: async (request: AIProviderRequest) => {
      const fetchImpl = resolveFetchImpl(options.fetchImpl);
      const apiKey = resolveOpenAIApiKey(options.apiKey);
      if (!apiKey) {
        throw new Error(
          "OpenAI API key is missing. Pass apiKey to openAIProvider() or configure NEXT_PUBLIC_OPENAI_API_KEY/OPENAI_API_KEY.",
        );
      }

      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: buildOpenAIRequestHeaders(apiKey, options),
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `OpenAI request failed (${response.status}): ${errorText.slice(0, 500)}`,
        );
      }

      const payload = (await response.json()) as OpenAIChatCompletionResponse;
      const content = resolveOpenAIStyleMessageContent(payload);
      if (!content) {
        throw new Error("OpenAI response did not include message content.");
      }

      return content;
    },
  };
};

export const groqProvider = (
  options: GroqProviderOptions = {},
): AIProvider => {
  const model = options.model ?? DEFAULT_GROQ_MODEL;
  const baseUrl = options.baseUrl ?? DEFAULT_GROQ_BASE_URL;

  return {
    name: "groq",
    complete: async (request: AIProviderRequest) => {
      const fetchImpl = resolveFetchImpl(options.fetchImpl);
      const apiKey = resolveGroqApiKey(options.apiKey);
      if (!apiKey) {
        throw new Error(
          "Groq API key is missing. Pass apiKey to groqProvider() or configure NEXT_PUBLIC_GROQ_API_KEY/GROQ_API_KEY.",
        );
      }

      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Groq request failed (${response.status}): ${errorText.slice(0, 500)}`,
        );
      }

      const payload = (await response.json()) as OpenAIChatCompletionResponse;
      const content = resolveOpenAIStyleMessageContent(payload);
      if (!content) {
        throw new Error("Groq response did not include message content.");
      }

      return content;
    },
  };
};

export const geminiProvider = (
  options: GeminiProviderOptions = {},
): AIProvider => {
  const model = options.model ?? DEFAULT_GEMINI_MODEL;
  const baseUrl = options.baseUrl ?? DEFAULT_GEMINI_BASE_URL;

  return {
    name: "gemini",
    complete: async (request: AIProviderRequest) => {
      const fetchImpl = resolveFetchImpl(options.fetchImpl);
      const apiKey = resolveGeminiApiKey(options.apiKey);
      if (!apiKey) {
        throw new Error(
          "Gemini API key is missing. Pass apiKey to geminiProvider() or configure NEXT_PUBLIC_GEMINI_API_KEY/GEMINI_API_KEY.",
        );
      }

      const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: request.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: request.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Gemini request failed (${response.status}): ${errorText.slice(0, 500)}`,
        );
      }

      const payload = (await response.json()) as GeminiGenerateContentResponse;
      const content = resolveGeminiContent(payload);
      if (!content) {
        throw new Error("Gemini response did not include text content.");
      }

      return content;
    },
  };
};

export const huggingFaceProvider = (
  options: HuggingFaceProviderOptions = {},
): AIProvider => {
  const model = options.model ?? DEFAULT_HUGGINGFACE_MODEL;
  const baseUrl = options.baseUrl ?? DEFAULT_HUGGINGFACE_BASE_URL;

  return {
    name: "huggingface",
    complete: async (request: AIProviderRequest) => {
      const fetchImpl = resolveFetchImpl(options.fetchImpl);
      const apiKey = resolveHuggingFaceApiKey(options.apiKey);
      if (!apiKey) {
        throw new Error(
          "Hugging Face API key is missing. Pass apiKey to huggingFaceProvider() or configure NEXT_PUBLIC_HUGGINGFACE_API_KEY/HUGGINGFACE_API_KEY.",
        );
      }

      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Hugging Face request failed (${response.status}): ${errorText.slice(0, 500)}`,
        );
      }

      const payload = (await response.json()) as OpenAIChatCompletionResponse;
      const content = resolveOpenAIStyleMessageContent(payload);
      if (!content) {
        throw new Error("Hugging Face response did not include message content.");
      }

      return content;
    },
  };
};

export const resolveAIProviderFromEnv = (
  options: Pick<CreateAIProviderFromEnvOptions, "provider" | "providerEnvVar"> = {},
): SupportedAIProvider => {
  if (options.provider) return resolveProviderName(options.provider);

  const providerFromCustomEnv = options.providerEnvVar
    ? readEnv(options.providerEnvVar)
    : undefined;
  const providerFromDefaultEnv = resolveFirstEnv([
    "NEXT_PUBLIC_AI_PROVIDER",
    "AI_PROVIDER",
  ]);

  return resolveProviderName(providerFromCustomEnv ?? providerFromDefaultEnv);
};

export const createAIProviderFromEnv = (
  options: CreateAIProviderFromEnvOptions = {},
): AIProvider => {
  const providerName = resolveAIProviderFromEnv(options);
  const modelOverride = options.modelByProvider?.[providerName];

  if (providerName === "openai") {
    return openAIProvider({
      model: modelOverride,
      fetchImpl: options.fetchImpl,
    });
  }

  if (providerName === "groq") {
    return groqProvider({
      model: modelOverride,
      fetchImpl: options.fetchImpl,
    });
  }

  if (providerName === "gemini") {
    return geminiProvider({
      model: modelOverride,
      fetchImpl: options.fetchImpl,
    });
  }

  return huggingFaceProvider({
    model: modelOverride,
    fetchImpl: options.fetchImpl,
  });
};
