import type { NextApiRequest, NextApiResponse } from "next";
import type { SupportedAIProvider } from "@/plugins/aiProvider";

type ProviderKeyStatus = Record<SupportedAIProvider, boolean>;

type AIEnvStatusResponse = {
  provider: {
    aiProvider: string | null;
    nextPublicAiProvider: string | null;
  };
  keys: {
    server: ProviderKeyStatus;
    client: ProviderKeyStatus;
  };
};

const buildServerKeyStatus = (): ProviderKeyStatus => ({
  openai: Boolean(process.env.OPENAI_API_KEY),
  groq: Boolean(process.env.GROQ_API_KEY),
  gemini: Boolean(process.env.GEMINI_API_KEY),
  huggingface: Boolean(process.env.HUGGINGFACE_API_KEY),
});

const buildClientKeyStatusFromServerEnv = (): ProviderKeyStatus => ({
  openai: Boolean(process.env.NEXT_PUBLIC_OPENAI_API_KEY),
  groq: Boolean(process.env.NEXT_PUBLIC_GROQ_API_KEY),
  gemini: Boolean(process.env.NEXT_PUBLIC_GEMINI_API_KEY),
  huggingface: Boolean(process.env.NEXT_PUBLIC_HUGGINGFACE_API_KEY),
});

export default function handler(
  _req: NextApiRequest,
  res: NextApiResponse<AIEnvStatusResponse>,
) {
  res.status(200).json({
    provider: {
      aiProvider: process.env.AI_PROVIDER ?? null,
      nextPublicAiProvider: process.env.NEXT_PUBLIC_AI_PROVIDER ?? null,
    },
    keys: {
      server: buildServerKeyStatus(),
      client: buildClientKeyStatusFromServerEnv(),
    },
  });
}
