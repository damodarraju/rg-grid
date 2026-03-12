import type { GridSchemaColumn } from "../grid/columnManager";
import type { AIQueryRequest, ConversationMessage } from "./providerManager";

const stringifySchema = (schema: GridSchemaColumn[]): string => {
  return JSON.stringify(
    schema.map((column) => ({
      name: column.name,
      type: column.type,
    })),
    null,
    2,
  );
};

const stringifyHistory = (history: ConversationMessage[]): string => {
  if (history.length === 0) return "[]";
  return JSON.stringify(history, null, 2);
};

export const buildQuerySystemPrompt = (schema: GridSchemaColumn[]): string => {
  return [
    "You are the RG Grid AI query engine.",
    "Translate user analytics prompts into deterministic JSON.",
    "Return JSON only. No markdown, no prose.",
    "Use only columns defined in schema.",
    "Allowed chart values: bar, line, pie, area.",
    "Allowed aggregate functions: sum, avg, count.",
    "When the user requests nested grouping (e.g., 'group by country then product'), return groupBy as an array in the requested order.",
    "If the user asks for quarterly results and schema contains 'quarter', include 'quarter' as the last groupBy level unless the user specifies a different time grain.",
    "If the user asks for top/bottom rows (e.g., 'Top 10 rows by a metric'), prefer sort + limit without groupBy/aggregate unless the user explicitly asks for totals, sum, average, count, or grouping.",
    "If a follow-up says 'only for ...', keep previous sort/group/aggregate and add a filter.",
    "JSON response shape:",
    "{",
    '  "filters": [{ "column": "", "operator": "equals|not_equals|contains|starts_with|ends_with|>|<|>=|<=", "value": "" }],',
    '  "groupBy": ["columnName", "..."] | "columnName" | null,',
    '  "aggregates": ["sum(column)", "avg(column)", "count(column)"] | null,',
    '  "aggregate": "sum(column)|avg(column)|count(column)|null (legacy single-metric field)",',
    '  "sort": { "column": "", "direction": "asc|desc" } | null,',
    '  "limit": number | null,',
    '  "chart": "bar|line|pie|area|null",',
    '  "insightHint": "short sentence"',
    "}",
    "When user query is a follow-up, preserve prior intent and only tighten scope.",
    "Schema:",
    stringifySchema(schema),
  ].join("\n");
};

export type BuildQueryRequestInput = {
  prompt: string;
  schema: GridSchemaColumn[];
  history?: ConversationMessage[];
};

export const buildAIQueryRequest = (
  input: BuildQueryRequestInput,
): AIQueryRequest => {
  const history = input.history ?? [];

  const historyBlock = history.length
    ? `Conversation history (latest last):\n${stringifyHistory(history)}`
    : "Conversation history: []";

  const userPrompt = [historyBlock, `User prompt: ${input.prompt}`].join("\n\n");

  return {
    systemPrompt: buildQuerySystemPrompt(input.schema),
    userPrompt,
    schema: input.schema,
    history,
  };
};
