import type {
  AIAggregateAction,
  AIFilterAction,
  AIGroupAction,
  AILimitAction,
  AISortAction,
  GridAction,
  GridFilterOperator,
  GridSchema,
  PromptResult,
  Rule,
} from "../types/nlq";
import { DEFAULT_PROMPT_RULES } from "./rules";

const FILTER_OPERATORS = new Set<GridFilterOperator>([
  "equals",
  ">",
  "<",
  ">=",
  "<=",
  "contains",
]);
const SORT_DIRECTIONS = new Set<AISortAction["direction"]>(["asc", "desc"]);
const AGGREGATE_FNS = new Set<AIAggregateAction["fn"]>([
  "sum",
  "avg",
  "min",
  "max",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const normalizePrompt = (prompt: string): string =>
  prompt.replace(/\s+/g, " ").trim();

const splitPromptSegments = (prompt: string): string[] => {
  const parts = prompt
    .split(/\b(?:with|and)\b/gi)
    .map((entry) => normalizePrompt(entry))
    .filter(Boolean);

  const all = [normalizePrompt(prompt), ...parts];
  const seen = new Set<string>();
  const unique: string[] = [];
  all.forEach((entry) => {
    const key = entry.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(entry);
  });
  return unique;
};

const normalizeColumnMap = (schema: GridSchema): Map<string, string> => {
  const map = new Map<string, string>();
  schema.columns.forEach((column) => {
    map.set(column.key.toLowerCase(), column.key);
  });
  return map;
};

const resolveColumn = (
  column: unknown,
  columnsByLower: Map<string, string>,
): string | null => {
  if (typeof column !== "string") return null;
  const normalized = column.trim();
  if (!normalized) return null;
  return columnsByLower.get(normalized.toLowerCase()) ?? null;
};

const toPositiveInt = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = Math.floor(value);
    return parsed > 0 ? parsed : null;
  }
  if (typeof value === "string") {
    const parsed = Number(value.trim());
    if (!Number.isFinite(parsed)) return null;
    const floored = Math.floor(parsed);
    return floored > 0 ? floored : null;
  }
  return null;
};

const normalizeFeedback = (feedback: unknown): string[] => {
  if (!Array.isArray(feedback)) return [];
  const seen = new Set<string>();
  const lines: string[] = [];

  feedback.forEach((entry) => {
    if (typeof entry !== "string") return;
    const line = entry.trim();
    if (!line || seen.has(line)) return;
    seen.add(line);
    lines.push(line);
  });

  return lines;
};

const getRawActions = (result: unknown): unknown[] => {
  if (Array.isArray(result)) return result;
  if (!isRecord(result)) return [];
  if (Array.isArray(result.actions)) return result.actions;
  if (Array.isArray(result.operations)) return result.operations;
  if (Array.isArray(result.steps)) return result.steps;
  if (isRecord(result.action)) return [result.action];
  return [];
};

const asString = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
};

const buildActionFeedback = (action: GridAction): string => {
  if (action.type === "filter") {
    if (action.operator === "contains") {
      return `Filtered ${action.column} contains "${String(action.value)}"`;
    }
    return `Filtered ${action.column} ${action.operator} ${String(action.value)}`;
  }
  if (action.type === "sort") {
    return `Sorted by ${action.column} (${action.direction})`;
  }
  if (action.type === "group") {
    return `Grouped by ${action.columns.join(", ")}`;
  }
  if (action.type === "limit") {
    return `Showing top ${action.count} rows`;
  }
  const groupedSuffix = action.groupBy ? ` by ${action.groupBy}` : "";
  return `Aggregated ${action.column} with ${action.fn}${groupedSuffix}`;
};

export const buildFeedbackFromActions = (actions: GridAction[]): string[] => {
  return actions.map((action) => buildActionFeedback(action));
};

const normalizePromptActions = (
  actionsInput: unknown[],
  schema: GridSchema,
): GridAction[] => {
  const columnsByLower = normalizeColumnMap(schema);
  const normalizedActions: GridAction[] = [];
  const groupColumns: string[] = [];
  let sortAction: AISortAction | null = null;
  let limitAction: AILimitAction | null = null;
  let aggregateAction: AIAggregateAction | null = null;
  const filterDedup = new Set<string>();

  const appendFilter = (filter: AIFilterAction) => {
    const dedupeKey = `${filter.column}::${filter.operator}::${String(filter.value)}`;
    if (filterDedup.has(dedupeKey)) return;
    filterDedup.add(dedupeKey);
    normalizedActions.push(filter);
  };

  const mergeGroupColumns = (columns: string[]) => {
    columns.forEach((column) => {
      if (!groupColumns.includes(column)) {
        groupColumns.push(column);
      }
    });
  };

  actionsInput.forEach((entry) => {
    if (!isRecord(entry) || typeof entry.type !== "string") return;
    const type = entry.type.trim().toLowerCase();

    if (type === "filter") {
      const column = resolveColumn(entry.column, columnsByLower);
      const operator = asString(entry.operator) as GridFilterOperator | null;
      if (!column || !operator || !FILTER_OPERATORS.has(operator)) return;
      if (!Object.prototype.hasOwnProperty.call(entry, "value")) return;
      appendFilter({
        type: "filter",
        column,
        operator,
        value: entry.value,
      });
      return;
    }

    if (type === "sort") {
      const column = resolveColumn(entry.column, columnsByLower);
      const direction = asString(entry.direction) as AISortAction["direction"] | null;
      if (!column || !direction || !SORT_DIRECTIONS.has(direction)) return;
      sortAction = { type: "sort", column, direction };
      return;
    }

    if (type === "group") {
      const rawColumns: string[] = Array.isArray(entry.columns)
        ? entry.columns.filter((value): value is string => typeof value === "string")
        : typeof entry.column === "string"
          ? [entry.column]
          : [];
      if (rawColumns.length === 0) return;

      const resolved = rawColumns
        .map((column) => resolveColumn(column, columnsByLower))
        .filter((column): column is string => Boolean(column));
      if (resolved.length === 0) return;
      mergeGroupColumns(resolved);
      return;
    }

    if (type === "limit") {
      const count = toPositiveInt(entry.count);
      if (!count) return;
      limitAction = { type: "limit", count };
      return;
    }

    if (type === "aggregate") {
      const column = resolveColumn(entry.column, columnsByLower);
      const fn = asString(entry.fn) as AIAggregateAction["fn"] | null;
      const groupBy = resolveColumn(entry.groupBy, columnsByLower);
      if (!column || !fn || !AGGREGATE_FNS.has(fn)) return;
      aggregateAction = {
        type: "aggregate",
        column,
        fn,
        groupBy: groupBy ?? undefined,
      };
    }
  });

  if (sortAction) normalizedActions.push(sortAction);
  if (groupColumns.length > 0) {
    normalizedActions.push({ type: "group", columns: groupColumns });
  }
  const normalizedAggregate = aggregateAction as AIAggregateAction | null;
  if (normalizedAggregate) {
    const aggregateWithGroup =
      !normalizedAggregate.groupBy && groupColumns.length > 0
        ? { ...normalizedAggregate, groupBy: groupColumns[0] }
        : normalizedAggregate;
    normalizedActions.push(aggregateWithGroup);
  }
  if (limitAction) normalizedActions.push(limitAction);

  return normalizedActions;
};

export const validatePromptResult = (
  result: unknown,
  schema: GridSchema,
): PromptResult => {
  const actions = normalizePromptActions(getRawActions(result), schema);
  const feedback = normalizeFeedback(
    isRecord(result) ? result.feedback : undefined,
  );

  return {
    actions,
    feedback: feedback.length > 0 ? feedback : buildFeedbackFromActions(actions),
  };
};

const parseSegment = (
  segment: string,
  schema: GridSchema,
  rules: Rule[],
): GridAction[] => {
  for (const rule of rules) {
    const match = segment.match(rule.pattern);
    if (!match) continue;
    const actions = rule.parse(match, schema);
    if (actions.length > 0) return actions;
  }
  return [];
};

export const parsePrompt = (
  prompt: string,
  schema: GridSchema,
  rules: Rule[] = DEFAULT_PROMPT_RULES,
): PromptResult | null => {
  const normalized = normalizePrompt(prompt);
  if (!normalized) return null;

  const segments = splitPromptSegments(normalized);
  const rawActions: GridAction[] = [];

  segments.forEach((segment) => {
    const actions = parseSegment(segment, schema, rules);
    rawActions.push(...actions);
  });

  const result = validatePromptResult({ actions: rawActions }, schema);
  if (result.actions.length === 0) return null;
  return result;
};
