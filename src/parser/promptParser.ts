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
} from "../types/aiPromptTypes";
import {
  DEFAULT_PROMPT_RULES,
  createPromptRuleContext,
  type PromptRule,
  type PromptRuleAccumulator,
} from "./rules";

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
      sortAction = {
        type: "sort",
        column,
        direction,
      };
      return;
    }

    if (type === "group") {
      const rawColumns: string[] = Array.isArray(entry.columns)
        ? entry.columns.filter((value): value is string => typeof value === "string")
        : typeof entry.column === "string"
          ? [entry.column]
          : [];
      if (rawColumns.length === 0) return;

      const resolvedColumns = rawColumns
        .map((column) => resolveColumn(column, columnsByLower))
        .filter((column): column is string => Boolean(column));
      if (resolvedColumns.length === 0) return;
      mergeGroupColumns(resolvedColumns);
      return;
    }

    if (type === "limit") {
      const count = toPositiveInt(entry.count);
      if (!count) return;
      limitAction = {
        type: "limit",
        count,
      };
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

  if (sortAction) {
    normalizedActions.push(sortAction);
  }
  if (groupColumns.length > 0) {
    normalizedActions.push({
      type: "group",
      columns: groupColumns,
    });
  }
  const normalizedAggregate = aggregateAction as AIAggregateAction | null;
  if (normalizedAggregate) {
    const aggregateWithGroup: AIAggregateAction =
      !normalizedAggregate.groupBy && groupColumns.length > 0
        ? {
            ...normalizedAggregate,
            groupBy: groupColumns[0],
          }
        : normalizedAggregate;
    normalizedActions.push(aggregateWithGroup);
  }
  if (limitAction) {
    normalizedActions.push(limitAction);
  }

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

const createAccumulator = (): {
  state: {
    filters: AIFilterAction[];
    sort: AISortAction | null;
    groupColumns: string[];
    limit: AILimitAction | null;
    aggregate: AIAggregateAction | null;
    feedback: string[];
  };
  api: PromptRuleAccumulator;
} => {
  const state = {
    filters: [] as AIFilterAction[],
    sort: null as AISortAction | null,
    groupColumns: [] as string[],
    limit: null as AILimitAction | null,
    aggregate: null as AIAggregateAction | null,
    feedback: [] as string[],
  };
  const filterDedup = new Set<string>();
  const feedbackDedup = new Set<string>();

  const api: PromptRuleAccumulator = {
    addFilter: (action) => {
      const column = action.column.trim();
      if (!column) return;
      const dedupeKey = `${column}::${action.operator}::${String(action.value)}`;
      if (filterDedup.has(dedupeKey)) return;
      filterDedup.add(dedupeKey);
      state.filters.push({
        type: "filter",
        column,
        operator: action.operator,
        value: action.value,
      });
    },
    setSort: (action) => {
      const column = action.column.trim();
      if (!column) return;
      state.sort = {
        type: "sort",
        column,
        direction: action.direction,
      };
    },
    setGroup: (action) => {
      action.columns.forEach((column) => {
        const normalized = column.trim();
        if (!normalized || state.groupColumns.includes(normalized)) return;
        state.groupColumns.push(normalized);
      });
    },
    setLimit: (action) => {
      const count = toPositiveInt(action.count);
      if (!count) return;
      state.limit = {
        type: "limit",
        count,
      };
    },
    setAggregate: (action) => {
      const column = action.column.trim();
      if (!column) return;
      state.aggregate = {
        type: "aggregate",
        column,
        fn: action.fn,
        groupBy: action.groupBy?.trim() || undefined,
      };
    },
    addFeedback: (message) => {
      const normalized = message.trim();
      if (!normalized || feedbackDedup.has(normalized)) return;
      feedbackDedup.add(normalized);
      state.feedback.push(normalized);
    },
    hasActionType: (type) => {
      if (type === "filter") return state.filters.length > 0;
      if (type === "sort") return Boolean(state.sort);
      if (type === "group") return state.groupColumns.length > 0;
      if (type === "limit") return Boolean(state.limit);
      return Boolean(state.aggregate);
    },
    getGroupColumns: () => [...state.groupColumns],
  };

  return { state, api };
};

export const parsePrompt = (
  prompt: string,
  schema: GridSchema,
  rules: PromptRule[] = DEFAULT_PROMPT_RULES,
): PromptResult => {
  if (!prompt || prompt.trim().length === 0) {
    return {
      actions: [],
      feedback: ["Enter a prompt to apply grid actions."],
    };
  }

  const context = createPromptRuleContext(prompt, schema);
  const { state, api } = createAccumulator();

  rules.forEach((rule) => {
    rule(context, api);
  });

  const draftActions: GridAction[] = [...state.filters];
  if (state.sort) draftActions.push(state.sort);
  if (state.groupColumns.length > 0) {
    draftActions.push({
      type: "group",
      columns: [...state.groupColumns],
    });
  }
  if (state.aggregate) {
    const resolvedAggregate: AIAggregateAction = state.aggregate.groupBy
      ? state.aggregate
      : state.groupColumns.length > 0
        ? { ...state.aggregate, groupBy: state.groupColumns[0] }
        : state.aggregate;
    draftActions.push(resolvedAggregate);
  }
  if (state.limit) draftActions.push(state.limit);

  const validated = validatePromptResult(
    {
      actions: draftActions,
      feedback: state.feedback,
    },
    schema,
  );

  if (validated.actions.length > 0) return validated;

  return {
    actions: [],
    feedback: [
      "No matching rule found. Try prompts like 'Top 5 customers by revenue' or 'Revenue > 10000'.",
    ],
  };
};
