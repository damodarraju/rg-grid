import type { IntentType } from "./types";

const EXPLAIN_KEYWORDS = [
  "explain",
  "describe",
  "tell me about",
  "what does this",
  "summarise",
  "summarize",
  "what is this",
  "overview",
  "give me an overview",
];

const INSIGHTS_KEYWORDS = [
  "insight",
  "insights",
  "analyse",
  "analyze",
  "analysis",
  "find patterns",
  "what patterns",
  "trends",
  "trend",
  "anomal",
  "outlier",
  "what's interesting",
  "whats interesting",
  "find issues",
  "what should i know",
  "key findings",
];

const RULE_SUGGESTION_KEYWORDS = [
  "suggest rules",
  "suggest a rule",
  "recommend rules",
  "what rules",
  "rule suggestions",
  "auto rules",
  "highlight suggestions",
  "flag suggestions",
  "what should be flagged",
  "what should be highlighted",
  "use rule engine",
  "give me rules",
  "create rules for me",
];

function matchesAny(prompt: string, keywords: string[]): boolean {
  const lower = prompt.toLowerCase();
  return keywords.some((keyword) => lower.includes(keyword));
}

export function classifyIntent(prompt: string): IntentType {
  if (matchesAny(prompt, RULE_SUGGESTION_KEYWORDS)) return "rule-suggestions";
  if (matchesAny(prompt, INSIGHTS_KEYWORDS)) return "insights";
  if (matchesAny(prompt, EXPLAIN_KEYWORDS)) return "explain";
  return "transform";
}
