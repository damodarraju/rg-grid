import { createHttpProvider, type AIProvider } from "./providerManager";

export const createHuggingFaceProvider = (
  endpoint = "/api/ai-complete",
  fetchImpl?: typeof fetch,
): AIProvider => {
  return createHttpProvider("huggingface", endpoint, fetchImpl ?? fetch);
};
