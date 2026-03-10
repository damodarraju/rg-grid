import { createHttpProvider, type AIProvider } from "./providerManager";

export const createOpenAIProvider = (
  endpoint = "/api/ai-complete",
  fetchImpl?: typeof fetch,
): AIProvider => {
  return createHttpProvider("openai", endpoint, fetchImpl ?? fetch);
};
