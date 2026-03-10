import type { GridCommand } from "../grid/gridCommands";

export type GridFilterOperator =
  | "equals"
  | ">"
  | "<"
  | ">="
  | "<="
  | "contains";

export type AIFilterAction = Extract<GridCommand, { type: "filter" }>;
export type AISortAction = Extract<GridCommand, { type: "sort" }>;
export type AIGroupAction = Extract<GridCommand, { type: "group" }>;
export type AILimitAction = Extract<GridCommand, { type: "limit" }>;
export type AIAggregateAction = Extract<GridCommand, { type: "aggregate" }>;

export type PromptResult = {
  actions: GridCommand[];
  feedback: string[];
};

export type GridSchemaColumnType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "unknown";

export type GridSchemaColumn = {
  key: string;
  type: GridSchemaColumnType;
};

export type GridSchema = {
  columns: GridSchemaColumn[];
};

export type Rule = {
  pattern: RegExp;
  parse: (match: RegExpMatchArray, schema: GridSchema) => GridCommand[];
};

export type AIProvider = {
  interpret: (prompt: string, schema: GridSchema) => Promise<PromptResult>;
};

export type PromptInterpreter = (
  prompt: string,
  schema: GridSchema,
) => PromptResult | null;

export type AIResponse = PromptResult;

export const DEFAULT_AI_PROMPT_SUGGESTIONS = [
  "Show top customers by revenue",
  "Customers from Germany",
  "Sort by highest revenue",
  "Group revenue by country",
  "Group by country then customer",
  "Revenue > 10000",
  "Orders < 5",
  "Total revenue by country",
];

export const DEFAULT_AI_PROMPT_EXAMPLES = DEFAULT_AI_PROMPT_SUGGESTIONS;
