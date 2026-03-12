export type GridFilterOperator =
  | "equals"
  | ">"
  | "<"
  | ">="
  | "<="
  | "contains";

export type FilterGridAction = {
  type: "filter";
  column: string;
  operator: GridFilterOperator;
  value: unknown;
};

export type SortGridAction = {
  type: "sort";
  column: string;
  direction: "asc" | "desc";
};

export type GroupGridAction = {
  type: "group";
  columns: string[];
};

export type LimitGridAction = {
  type: "limit";
  count: number;
};

export type AggregateGridAction = {
  type: "aggregate";
  column: string;
  fn: "sum" | "avg" | "min" | "max";
  groupBy?: string;
};

export type GridAction =
  | FilterGridAction
  | SortGridAction
  | GroupGridAction
  | LimitGridAction
  | AggregateGridAction;

export type PromptResult = {
  actions: GridAction[];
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
  parse: (match: RegExpMatchArray, schema: GridSchema) => GridAction[];
};

export type AIProvider = {
  interpret: (prompt: string, schema: GridSchema) => Promise<PromptResult>;
};

export type PromptInterpreter = (
  prompt: string,
  schema: GridSchema,
) => PromptResult | null;

export type AIFilterAction = FilterGridAction;
export type AISortAction = SortGridAction;
export type AIGroupAction = GroupGridAction;
export type AILimitAction = LimitGridAction;
export type AIAggregateAction = AggregateGridAction;
export type AIResponse = PromptResult;

export const DEFAULT_AI_PROMPT_SUGGESTIONS = [
  "Top 10 rows by <metric>",
  "Sort by <metric> desc",
  "Total <metric> by <dimension>",
  "Average <metric> by <dimension>",
  "Group <metric> by <dimension> then <dimension>",
  "<metric> > 1000",
  "Group by <dimension> then <dimension>",
  "Show 20",
];

export const DEFAULT_AI_PROMPT_EXAMPLES = DEFAULT_AI_PROMPT_SUGGESTIONS;
