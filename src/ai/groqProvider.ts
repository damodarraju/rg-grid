import { createHttpProvider, type AIProvider } from "./providerManager";

export const createGroqProvider = (
  endpoint = "/api/ai-complete",
  fetchImpl?: typeof fetch,
): AIProvider => {
  return createHttpProvider("groq", endpoint, fetchImpl ?? fetch);
};
