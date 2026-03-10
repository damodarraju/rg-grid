export type QueryScopeValue = "auto" | "fresh" | "continue";

const CONTINUATION_START_PATTERN =
  /^(and|also|then|only|only for|what about|now|continue|same|narrow|just|filter|where)\b/;

const FOLLOW_UP_FOR_PATTERN = /^(for\s+q[1-4]\b|for\s+20\d{2}\b)/;

export const isContinuationPrompt = (prompt: string): boolean => {
  const normalized = prompt.trim().toLowerCase();
  if (!normalized) return false;
  return (
    CONTINUATION_START_PATTERN.test(normalized) ||
    FOLLOW_UP_FOR_PATTERN.test(normalized)
  );
};

export const resolveContinuationFromScope = (
  scope: QueryScopeValue,
  prompt: string,
): boolean => {
  if (scope === "continue") return true;
  if (scope === "fresh") return false;
  return isContinuationPrompt(prompt);
};
