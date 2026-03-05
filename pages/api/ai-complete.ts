import type { NextApiRequest, NextApiResponse } from "next";
import {
  createAIProviderFromEnv,
  type SupportedAIProvider,
} from "@/plugins/aiProvider";
import type { AIProviderRequest, AIResponse } from "@/types/ai";

type AICompleteBody = {
  provider?: SupportedAIProvider;
  request?: AIProviderRequest;
};

type AICompleteResponse = {
  content?: string | AIResponse;
  error?: string;
};

const SUPPORTED_PROVIDER_SET = new Set<SupportedAIProvider>([
  "openai",
  "groq",
  "gemini",
  "huggingface",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isValidRequestPayload = (value: unknown): value is AIProviderRequest => {
  if (!isRecord(value)) return false;
  if (typeof value.systemPrompt !== "string") return false;
  if (typeof value.userPrompt !== "string") return false;
  if (!isRecord(value.schema)) return false;
  if (!Array.isArray(value.schema.columns)) return false;
  return true;
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AICompleteResponse>,
) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const body = (req.body ?? {}) as AICompleteBody;
  const provider = body.provider ?? "openai";
  if (!SUPPORTED_PROVIDER_SET.has(provider)) {
    res.status(400).json({ error: "Unsupported provider." });
    return;
  }

  if (!isValidRequestPayload(body.request)) {
    res.status(400).json({ error: "Invalid AI request payload." });
    return;
  }

  try {
    const providerClient = createAIProviderFromEnv({ provider });
    const content = await providerClient.complete(body.request);
    res.status(200).json({ content });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "AI completion failed on server.";
    res.status(500).json({ error: message });
  }
}
