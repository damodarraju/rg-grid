import { createHttpProvider, type AIProvider } from "./providerManager";

export const createGeminiProvider = (
  endpoint = "/api/ai-complete",
  fetchImpl?: typeof fetch,
): AIProvider => {
  return createHttpProvider("gemini", endpoint, fetchImpl ?? fetch);
};
