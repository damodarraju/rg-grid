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
    "Never return JSX, HTML, table definitions, or column definitions.",
    "Use only columns defined in schema.",
    "For chart requests, return chart configuration only (no query commands).",
    "Allowed aggregate functions: sum, avg, count.",
    "If the user asks for top/bottom rows (for example 'Top 10 customers by revenue'), prefer sort + limit without groupBy/aggregate unless the user explicitly asks for totals, sum, average, count, or grouping.",
    "If a follow-up says 'only for ...', keep previous sort/group/aggregate and add a filter.",
    "JSON response shape for query commands:",
    "{",
    '  "filters": [{ "column": "", "operator": "equals|contains|>|<|>=|<=", "value": "" }],',
    '  "groupBy": "columnName or null",',
    '  "aggregate": "sum(column)|avg(column)|count(column)|null",',
    '  "sort": { "column": "", "direction": "asc|desc" } | null,',
    '  "limit": number | null',
    "}",
    "JSON response shape for charts (chart-only):",
    "{",
    '  "chart": "bar|line|pie|area|scatter|graph",',
    '  "groupBy": "columnName",',
    '  "metric": "sum(column)|avg(column)|count(column)"',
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
