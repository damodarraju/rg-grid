export type GridFilterOperator = "equals" | ">" | "<" | "contains";

export type AIFilterAction = {
  type: "filter";
  column: string;
  operator: GridFilterOperator;
  value: unknown;
};

export type AISortAction = {
  type: "sort";
  column: string;
  direction: "asc" | "desc";
};

export type AIGroupAction = {
  type: "group";
  column: string;
};

export type AILimitAction = {
  type: "limit";
  count: number;
};

export type GridAction =
  | AIFilterAction
  | AISortAction
  | AIGroupAction
  | AILimitAction;

export type AIResponse = {
  actions: GridAction[];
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

export type AIProviderRequest = {
  systemPrompt: string;
  userPrompt: string;
  schema: GridSchema;
};

export type AIProvider = {
  name?: string;
  complete: (request: AIProviderRequest) => Promise<string | AIResponse>;
};

export const DEFAULT_AI_PROMPT_EXAMPLES = [
  "Show top customers by revenue",
  "Customers from Germany",
  "Sort by highest revenue",
  "Group revenue by country",
  "Group by country then customer",
];

const FILTER_OPERATORS = new Set<GridFilterOperator>([
  "equals",
  ">",
  "<",
  "contains",
]);
const SORT_DIRECTIONS = new Set<AISortAction["direction"]>(["asc", "desc"]);

type UnknownRecord = Record<string, unknown>;

const unwrapJsonPayload = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed.startsWith("```")) return trimmed;

  const firstBreak = trimmed.indexOf("\n");
  const fenceBody = firstBreak === -1 ? "" : trimmed.slice(firstBreak + 1);
  const lastFence = fenceBody.lastIndexOf("```");
  return (lastFence >= 0 ? fenceBody.slice(0, lastFence) : fenceBody).trim();
};

const parseJsonValue = (value: string): unknown => {
  const directPayload = unwrapJsonPayload(value);

  try {
    return JSON.parse(directPayload);
  } catch {
    const start = directPayload.indexOf("{");
    const end = directPayload.lastIndexOf("}");
    if (start === -1 || end <= start) {
      throw new Error("AI response did not include valid JSON.");
    }
    const jsonSlice = directPayload.slice(start, end + 1);
    return JSON.parse(jsonSlice);
  }
};

const isRecord = (value: unknown): value is UnknownRecord =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const assertNonEmptyString = (value: unknown, field: string): string => {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Invalid "${field}" in AI action.`);
  }
  return value.trim();
};

const normalizeToken = (value: string): string =>
  value.trim().toLowerCase().replace(/[\s_-]+/g, "");

const resolveKnownColumn = (
  raw: string,
  validColumns: Set<string>,
  validColumnsByLower: Map<string, string>,
): string => {
  if (validColumns.has(raw)) return raw;

  const lowerMatch = validColumnsByLower.get(raw.toLowerCase());
  if (lowerMatch) return lowerMatch;

  throw new Error(`Unknown column "${raw}" in AI action.`);
};

const resolveActionType = (value: UnknownRecord): GridAction["type"] => {
  const candidates = [value.type, value.action, value.operation, value.kind];

  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const normalized = normalizeToken(candidate);
    if (
      normalized === "filter" ||
      normalized === "where" ||
      normalized === "condition"
    ) {
      return "filter";
    }
    if (
      normalized === "sort" ||
      normalized === "orderby" ||
      normalized === "order"
    ) {
      return "sort";
    }
    if (normalized === "group" || normalized === "groupby") {
      return "group";
    }
    if (
      normalized === "limit" ||
      normalized === "take" ||
      normalized === "top" ||
      normalized === "first"
    ) {
      return "limit";
    }
  }

  throw new Error("Unsupported action type returned by AI.");
};

const pickFirstString = (value: unknown): string | null => {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string" && item.trim().length > 0) {
        return item.trim();
      }
      if (isRecord(item)) {
        const nested =
          pickFirstString(item.column) ??
          pickFirstString(item.key) ??
          pickFirstString(item.field);
        if (nested) return nested;
      }
    }
  }
  return null;
};

const resolveColumnName = (
  value: UnknownRecord,
  validColumns: Set<string>,
  validColumnsByLower: Map<string, string>,
): string => {
  const raw =
    pickFirstString(value.column) ??
    pickFirstString(value.key) ??
    pickFirstString(value.field) ??
    pickFirstString(value.by) ??
    pickFirstString(value.groupBy) ??
    pickFirstString(value.columnKey) ??
    pickFirstString(value.columns);

  if (!raw) {
    throw new Error('AI action is missing required field "column".');
  }

  return resolveKnownColumn(raw, validColumns, validColumnsByLower);
};

const collectColumnCandidates = (value: unknown): string[] => {
  if (typeof value === "string" && value.trim().length > 0) {
    return [value.trim()];
  }
  if (!Array.isArray(value)) {
    if (!isRecord(value)) return [];
    return [
      ...collectColumnCandidates(value.column),
      ...collectColumnCandidates(value.key),
      ...collectColumnCandidates(value.field),
      ...collectColumnCandidates(value.by),
      ...collectColumnCandidates(value.groupBy),
      ...collectColumnCandidates(value.columnKey),
      ...collectColumnCandidates(value.columns),
    ];
  }

  const columns: string[] = [];
  value.forEach((entry) => {
    columns.push(...collectColumnCandidates(entry));
  });
  return columns;
};

const resolveGroupColumns = (
  value: UnknownRecord,
  validColumns: Set<string>,
  validColumnsByLower: Map<string, string>,
): string[] => {
  const rawColumns = [
    ...collectColumnCandidates(value.columns),
    ...collectColumnCandidates(value.groupBy),
    ...collectColumnCandidates(value.by),
    ...collectColumnCandidates(value.column),
    ...collectColumnCandidates(value.field),
    ...collectColumnCandidates(value.key),
    ...collectColumnCandidates(value.columnKey),
  ];
  if (rawColumns.length === 0) {
    const single = resolveColumnName(value, validColumns, validColumnsByLower);
    return [single];
  }

  const seen = new Set<string>();
  const columns: string[] = [];

  rawColumns.forEach((column) => {
    const resolved = resolveKnownColumn(column, validColumns, validColumnsByLower);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    columns.push(resolved);
  });

  if (columns.length === 0) {
    throw new Error('AI action is missing required field "column".');
  }

  return columns;
};

const resolveFilterOperator = (value: UnknownRecord): GridFilterOperator => {
  const rawCandidate =
    pickFirstString(value.operator) ??
    pickFirstString(value.op) ??
    pickFirstString(value.comparator) ??
    pickFirstString(value.condition);

  // Default to equals when model omits operator for simple predicates.
  if (!rawCandidate) return "equals";

  const normalized = normalizeToken(rawCandidate);

  if (
    normalized === "equals" ||
    normalized === "equal" ||
    normalized === "eq" ||
    normalized === "is" ||
    normalized === "=" ||
    normalized === "==" ||
    normalized === "==="
  ) {
    return "equals";
  }
  if (
    normalized === "contains" ||
    normalized === "include" ||
    normalized === "includes" ||
    normalized === "like" ||
    normalized === "has" ||
    normalized === "in"
  ) {
    return "contains";
  }
  if (
    normalized === ">" ||
    normalized === "gt" ||
    normalized === "greaterthan" ||
    normalized === "greaterthanorequal" ||
    normalized === ">="
  ) {
    return ">";
  }
  if (
    normalized === "<" ||
    normalized === "lt" ||
    normalized === "lessthan" ||
    normalized === "lessthanorequal" ||
    normalized === "<="
  ) {
    return "<";
  }

  if (FILTER_OPERATORS.has(rawCandidate as GridFilterOperator)) {
    return rawCandidate as GridFilterOperator;
  }

  throw new Error("Invalid filter operator in AI action.");
};

const resolveFilterValue = (value: UnknownRecord): unknown => {
  if (Object.prototype.hasOwnProperty.call(value, "value")) {
    return value.value;
  }

  if (Object.prototype.hasOwnProperty.call(value, "val")) {
    return value.val;
  }

  if (Array.isArray(value.values) && value.values.length > 0) {
    return value.values[0];
  }

  if (Object.prototype.hasOwnProperty.call(value, "target")) {
    return value.target;
  }

  if (Object.prototype.hasOwnProperty.call(value, "match")) {
    return value.match;
  }

  throw new Error('Filter action must include a "value".');
};

const resolveSortDirection = (value: UnknownRecord): AISortAction["direction"] => {
  const rawCandidate =
    pickFirstString(value.direction) ??
    pickFirstString(value.order) ??
    pickFirstString(value.sort);

  if (!rawCandidate) return "asc";

  const normalized = normalizeToken(rawCandidate);
  if (
    normalized === "asc" ||
    normalized === "ascending" ||
    normalized === "lowtohigh" ||
    normalized === "lowest"
  ) {
    return "asc";
  }

  if (
    normalized === "desc" ||
    normalized === "descending" ||
    normalized === "hightolow" ||
    normalized === "highest" ||
    normalized === "-1"
  ) {
    return "desc";
  }

  if (SORT_DIRECTIONS.has(rawCandidate as AISortAction["direction"])) {
    return rawCandidate as AISortAction["direction"];
  }

  throw new Error("Invalid sort direction in AI action.");
};

const normalizeLimitCount = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.floor(value);
  }
  if (typeof value === "string") {
    const match = value.match(/-?\d+(\.\d+)?/);
    if (!match) return null;
    const parsed = Number(match[0]);
    if (Number.isNaN(parsed)) return null;
    return Math.floor(parsed);
  }
  return null;
};

const resolveLimitCount = (value: UnknownRecord): number => {
  const candidates = [
    value.count,
    value.limit,
    value.top,
    value.take,
    value.first,
    value.value,
    value.n,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeLimitCount(candidate);
    if (normalized !== null && normalized >= 1) return normalized;
  }

  throw new Error('Limit action "count" must be a positive integer.');
};

const validateFilterAction = (
  value: UnknownRecord,
  validColumns: Set<string>,
  validColumnsByLower: Map<string, string>,
): AIFilterAction => {
  const column = resolveColumnName(value, validColumns, validColumnsByLower);
  const operator = resolveFilterOperator(value);
  const filterValue = resolveFilterValue(value);

  return {
    type: "filter",
    column,
    operator,
    value: filterValue,
  };
};

const validateSortAction = (
  value: UnknownRecord,
  validColumns: Set<string>,
  validColumnsByLower: Map<string, string>,
): AISortAction => {
  const column = resolveColumnName(value, validColumns, validColumnsByLower);
  const direction = resolveSortDirection(value);

  return {
    type: "sort",
    column,
    direction,
  };
};

const validateGroupAction = (
  value: UnknownRecord,
  validColumns: Set<string>,
  validColumnsByLower: Map<string, string>,
): AIGroupAction[] => {
  const columns = resolveGroupColumns(value, validColumns, validColumnsByLower);

  return columns.map((column) => ({
    type: "group",
    column,
  }));
};

const validateLimitAction = (value: UnknownRecord): AILimitAction => {
  const count = resolveLimitCount(value);
  return {
    type: "limit",
    count,
  };
};

export const parseAIResponse = (payload: string | AIResponse): AIResponse => {
  const parsed = typeof payload === "string" ? parseJsonValue(payload) : payload;

  if (Array.isArray(parsed)) {
    return {
      actions: parsed as GridAction[],
    };
  }

  if (!isRecord(parsed)) {
    throw new Error("AI response must be a JSON object.");
  }

  if (Array.isArray(parsed.actions)) {
    return {
      actions: parsed.actions as GridAction[],
    };
  }

  if (Array.isArray(parsed.operations)) {
    return {
      actions: parsed.operations as GridAction[],
    };
  }

  if (Array.isArray(parsed.steps)) {
    return {
      actions: parsed.steps as GridAction[],
    };
  }

  if (isRecord(parsed.action)) {
    return {
      actions: [parsed.action as GridAction],
    };
  }

  throw new Error('AI response must include an "actions" array.');
};

export const validateAIResponse = (
  response: AIResponse,
  schema: GridSchema,
): AIResponse => {
  const validColumns = new Set(schema.columns.map((column) => column.key));
  const validColumnsByLower = new Map<string, string>();
  schema.columns.forEach((column) => {
    validColumnsByLower.set(column.key.toLowerCase(), column.key);
  });

  const actions: GridAction[] = [];

  response.actions.forEach((action) => {
    if (!isRecord(action)) {
      throw new Error("Each action must be a JSON object.");
    }

    const actionType = resolveActionType(action);

    if (actionType === "filter") {
      actions.push(
        validateFilterAction(action, validColumns, validColumnsByLower),
      );
      return;
    }
    if (actionType === "sort") {
      actions.push(validateSortAction(action, validColumns, validColumnsByLower));
      return;
    }
    if (actionType === "group") {
      actions.push(...validateGroupAction(action, validColumns, validColumnsByLower));
      return;
    }
    actions.push(validateLimitAction(action));
  });

  return { actions };
};

export const parseAndValidateAIResponse = (
  payload: string | AIResponse,
  schema: GridSchema,
): AIResponse => {
  const parsed = parseAIResponse(payload);
  return validateAIResponse(parsed, schema);
};

export const buildAIPromptSystemMessage = (schema: GridSchema): string => {
  const columns = JSON.stringify(schema.columns, null, 2);

  return `You are a data grid assistant.

Convert user requests into JSON actions.

Only return valid JSON.
Do not include markdown.
Do not include explanations.

Available columns:
${columns}

Allowed operations:
filter
sort
group
limit

Use multiple group actions for hierarchical grouping (parent to child order).

Allowed filter operators:
equals
>
<
contains

Allowed sort directions:
asc
desc

Return format:

{
  "actions": []
}

Example:

User: Show top customers by revenue

Response:
{
  "actions": [
    { "type": "sort", "column": "revenue", "direction": "desc" },
    { "type": "limit", "count": 10 }
  ]
}

User: Customers from Germany

Response:
{
  "actions": [
    { "type": "filter", "column": "country", "operator": "equals", "value": "Germany" }
  ]
}

User: Group revenue by country

Response:
{
  "actions": [
    { "type": "group", "column": "country" }
  ]
}

User: Group by country then customer

Response:
{
  "actions": [
    { "type": "group", "column": "country" },
    { "type": "group", "column": "customer" }
  ]
}`;
};
