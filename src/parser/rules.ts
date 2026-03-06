import type {
  AIAggregateAction,
  AIFilterAction,
  AIGroupAction,
  AILimitAction,
  AISortAction,
  GridAction,
  GridSchema,
  GridSchemaColumnType,
} from "../types/aiPromptTypes";

type ColumnMatcher = {
  key: string;
  type: GridSchemaColumnType;
  aliases: string[];
};

const LOCATION_COLUMN_HINT = /(country|region|state|city|location|market|nation)/i;

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const splitCamelCase = (value: string): string =>
  value.replace(/([a-z0-9])([A-Z])/g, "$1 $2");

const normalizePhrase = (value: string): string =>
  splitCamelCase(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const normalizeWord = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const singularize = (value: string): string => {
  if (value.length <= 3) return value;
  if (value.endsWith("ies")) return `${value.slice(0, -3)}y`;
  if (value.endsWith("ses")) return value.slice(0, -2);
  if (value.endsWith("s")) return value.slice(0, -1);
  return value;
};

const createAliases = (columnKey: string): string[] => {
  const normalized = normalizePhrase(columnKey);
  if (!normalized) return [];

  const tokens = normalized.split(" ").filter(Boolean);
  const aliasSet = new Set<string>();

  aliasSet.add(normalized);
  aliasSet.add(tokens.join(""));

  if (tokens.length > 0) {
    const singularTokens = tokens.map((token) => singularize(token));
    aliasSet.add(singularTokens.join(" "));
    aliasSet.add(singularTokens.join(""));
  }

  if (tokens.length === 1) {
    const token = tokens[0];
    aliasSet.add(singularize(token));
    aliasSet.add(`${singularize(token)}s`);
  }

  return [...aliasSet]
    .map((alias) => normalizePhrase(alias))
    .filter((alias) => alias.length > 0)
    .sort((left, right) => right.length - left.length);
};

const getComparableValue = (raw: unknown): string => {
  if (raw === null || raw === undefined) return "";
  return String(raw);
};

const mapAggregateFn = (token: string): AIAggregateAction["fn"] | null => {
  const normalized = normalizeWord(token);
  if (normalized === "total" || normalized === "sum") return "sum";
  if (
    normalized === "average" ||
    normalized === "avg" ||
    normalized === "mean"
  ) {
    return "avg";
  }
  if (normalized === "min" || normalized === "minimum") return "min";
  if (normalized === "max" || normalized === "maximum") return "max";
  return null;
};

const mapWordComparator = (token: string): AIFilterAction["operator"] | null => {
  const normalized = normalizePhrase(token);
  if (
    normalized === "greater than or equal to" ||
    normalized === "at least" ||
    normalized === "minimum of"
  ) {
    return ">=";
  }
  if (
    normalized === "less than or equal to" ||
    normalized === "at most" ||
    normalized === "maximum of"
  ) {
    return "<=";
  }
  if (
    normalized === "greater than" ||
    normalized === "more than" ||
    normalized === "over" ||
    normalized === "above"
  ) {
    return ">";
  }
  if (
    normalized === "less than" ||
    normalized === "fewer than" ||
    normalized === "under" ||
    normalized === "below"
  ) {
    return "<";
  }
  return null;
};

const mapSymbolComparator = (token: string): AIFilterAction["operator"] => {
  if (token === ">=") return ">=";
  if (token === "<=") return "<=";
  if (token === ">") return ">";
  if (token === "<") return "<";
  return "equals";
};

const toCount = (raw: string | undefined, fallback: number): number => {
  const parsed = raw ? Number(raw) : fallback;
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.floor(parsed);
};

const cleanFilterValue = (raw: string): string => {
  return raw
    .trim()
    .replace(/^["']+/, "")
    .replace(/["']+$/, "")
    .replace(/[.,;:]+$/, "")
    .trim();
};

const buildColumnMatchers = (schema: GridSchema): ColumnMatcher[] => {
  return schema.columns.map((column) => ({
    key: column.key,
    type: column.type,
    aliases: createAliases(column.key),
  }));
};

const earliestAliasIndex = (
  text: string,
  aliases: string[],
): { index: number; aliasLength: number } | null => {
  let bestIndex = Number.POSITIVE_INFINITY;
  let bestAliasLength = -1;

  aliases.forEach((alias) => {
    const normalizedAlias = normalizePhrase(alias);
    if (!normalizedAlias) return;
    const pattern = new RegExp(`\\b${escapeRegExp(normalizedAlias)}\\b`, "i");
    const match = pattern.exec(text);
    if (!match || match.index < 0) return;

    if (
      match.index < bestIndex ||
      (match.index === bestIndex && normalizedAlias.length > bestAliasLength)
    ) {
      bestIndex = match.index;
      bestAliasLength = normalizedAlias.length;
    }
  });

  if (!Number.isFinite(bestIndex)) return null;
  return { index: bestIndex, aliasLength: bestAliasLength };
};

type ColumnFilterOptions = {
  types?: GridSchemaColumnType[];
};

export type PromptRuleContext = {
  prompt: string;
  normalizedPrompt: string;
  schema: GridSchema;
  columns: ColumnMatcher[];
  findColumn: (text: string, options?: ColumnFilterOptions) => string | null;
  findColumnsInOrder: (
    text: string,
    options?: ColumnFilterOptions,
  ) => string[];
  getFirstColumnByType: (types: GridSchemaColumnType[]) => string | null;
  getPreferredFromColumn: () => string | null;
};

export type PromptRuleAccumulator = {
  addFilter: (action: AIFilterAction) => void;
  setSort: (action: AISortAction) => void;
  setGroup: (action: AIGroupAction) => void;
  setLimit: (action: AILimitAction) => void;
  setAggregate: (action: AIAggregateAction) => void;
  addFeedback: (message: string) => void;
  hasActionType: (type: GridAction["type"]) => boolean;
  getGroupColumns: () => string[];
};

export type PromptRule = (
  ctx: PromptRuleContext,
  acc: PromptRuleAccumulator,
) => void;

const supportsType = (
  matcher: ColumnMatcher,
  options?: ColumnFilterOptions,
): boolean => {
  if (!options?.types || options.types.length === 0) return true;
  return options.types.includes(matcher.type);
};

const resolveFilterColumns = (
  columns: ColumnMatcher[],
  options?: ColumnFilterOptions,
): ColumnMatcher[] => {
  return columns.filter((column) => supportsType(column, options));
};

export const createPromptRuleContext = (
  prompt: string,
  schema: GridSchema,
): PromptRuleContext => {
  const normalizedPrompt = normalizePhrase(prompt);
  const columns = buildColumnMatchers(schema);

  const findColumn = (
    text: string,
    options?: ColumnFilterOptions,
  ): string | null => {
    const normalizedText = normalizePhrase(text);
    if (!normalizedText) return null;

    let winner: { key: string; index: number; aliasLength: number } | null = null;
    const filteredColumns = resolveFilterColumns(columns, options);
    for (const column of filteredColumns) {
      const match = earliestAliasIndex(normalizedText, column.aliases);
      if (!match) continue;

      if (
        !winner ||
        match.index < winner.index ||
        (match.index === winner.index && match.aliasLength > winner.aliasLength)
      ) {
        winner = {
          key: column.key,
          index: match.index,
          aliasLength: match.aliasLength,
        };
      }
    }

    if (!winner) return null;
    return winner.key;
  };

  const findColumnsInOrder = (
    text: string,
    options?: ColumnFilterOptions,
  ): string[] => {
    const normalizedText = normalizePhrase(text);
    if (!normalizedText) return [];

    const matches: Array<{ key: string; index: number; aliasLength: number }> = [];

    const filteredColumns = resolveFilterColumns(columns, options);
    filteredColumns.forEach((column) => {
      const match = earliestAliasIndex(normalizedText, column.aliases);
      if (!match) return;
      matches.push({
        key: column.key,
        index: match.index,
        aliasLength: match.aliasLength,
      });
    });

    matches.sort((left, right) => {
      if (left.index !== right.index) return left.index - right.index;
      return right.aliasLength - left.aliasLength;
    });

    const seen = new Set<string>();
    const orderedColumns: string[] = [];
    matches.forEach((match) => {
      if (seen.has(match.key)) return;
      seen.add(match.key);
      orderedColumns.push(match.key);
    });
    return orderedColumns;
  };

  const getFirstColumnByType = (types: GridSchemaColumnType[]): string | null => {
    const candidate = columns.find((column) => types.includes(column.type));
    return candidate?.key ?? null;
  };

  const getPreferredFromColumn = (): string | null => {
    const stringColumns = columns.filter((column) => column.type === "string");
    const hinted = stringColumns.find((column) => LOCATION_COLUMN_HINT.test(column.key));
    return hinted?.key ?? stringColumns[0]?.key ?? null;
  };

  return {
    prompt,
    normalizedPrompt,
    schema,
    columns,
    findColumn,
    findColumnsInOrder,
    getFirstColumnByType,
    getPreferredFromColumn,
  };
};

const applyTopRule: PromptRule = (ctx, acc) => {
  const topMatch = /\btop\s*(\d+)?\b/i.exec(ctx.prompt);
  if (!topMatch) return;

  const byMatch = /\btop\s*(?:\d+)?\s+.*?\bby\s+(.+?)(?=$|,|\bwith\b|\bwhere\b|\bthen\b)/i.exec(
    ctx.prompt,
  );
  const count = toCount(topMatch[1], 10);
  const direction: AISortAction["direction"] = /\blowest|smallest\b/i.test(
    ctx.prompt,
  )
    ? "asc"
    : "desc";
  const sortColumn =
    ctx.findColumn(byMatch?.[1] ?? ctx.prompt, { types: ["number", "date"] }) ??
    ctx.getFirstColumnByType(["number", "date"]);
  if (!sortColumn) return;

  acc.setSort({
    type: "sort",
    column: sortColumn,
    direction,
  });
  acc.setLimit({
    type: "limit",
    count,
  });
};

const applyHighestLowestRule: PromptRule = (ctx, acc) => {
  if (/\b(?:sort|order)\s+by\b/i.test(ctx.prompt)) return;

  const match =
    /\b(highest|lowest)\s+(.+?)(?=$|,|\bwith\b|\bwhere\b|\bthen\b)/i.exec(
      ctx.prompt,
    );
  if (!match) return;

  const direction: AISortAction["direction"] =
    normalizeWord(match[1]) === "lowest" ? "asc" : "desc";
  const sortColumn =
    ctx.findColumn(match[2], { types: ["number", "date"] }) ??
    ctx.getFirstColumnByType(["number", "date"]);
  if (!sortColumn) return;

  acc.setSort({
    type: "sort",
    column: sortColumn,
    direction,
  });

  if (!acc.hasActionType("limit")) {
    acc.setLimit({
      type: "limit",
      count: 10,
    });
  }
};

const applySortRule: PromptRule = (ctx, acc) => {
  const match =
    /\b(?:sort|order)\s+by\s+(.+?)(?=$|,|\bwith\b|\bwhere\b|\bthen\b)/i.exec(
      ctx.prompt,
    );
  if (!match) return;

  const clause = match[1].trim();
  if (!clause) return;

  let direction: AISortAction["direction"] = "asc";
  if (
    /\b(desc|descending|highest|high\s*to\s*low|high-to-low)\b/i.test(clause)
  ) {
    direction = "desc";
  } else if (
    /\b(asc|ascending|lowest|low\s*to\s*high|low-to-high)\b/i.test(clause)
  ) {
    direction = "asc";
  }

  const cleanedClause = clause.replace(
    /\b(desc(?:ending)?|asc(?:ending)?|highest|lowest|high\s*to\s*low|high-to-low|low\s*to\s*high|low-to-high)\b/gi,
    " ",
  );
  const column =
    ctx.findColumn(cleanedClause, {
      types: ["string", "number", "date", "boolean"],
    }) ??
    ctx.findColumn(clause, {
      types: ["string", "number", "date", "boolean"],
    });
  if (!column) return;

  acc.setSort({
    type: "sort",
    column,
    direction,
  });
};

const applyGroupByRule: PromptRule = (ctx, acc) => {
  const match =
    /\bgroup\s+by\s+(.+?)(?=$|,|\bwith\b|\bwhere\b|\bsort\b|\btop\b)/i.exec(
      ctx.prompt,
    );
  if (!match) return;

  const columns = ctx.findColumnsInOrder(match[1], {
    types: ["string", "number", "date", "boolean"],
  });
  if (columns.length === 0) return;

  acc.setGroup({
    type: "group",
    columns,
  });
};

const applyGroupMeasureRule: PromptRule = (ctx, acc) => {
  const match =
    /\bgroup\s+(.+?)\s+by\s+(.+?)(?=$|,|\bwith\b|\bwhere\b|\bsort\b|\btop\b)/i.exec(
      ctx.prompt,
    );
  if (!match) return;
  if (/^\s*by\b/i.test(match[1])) return;

  const aggregateColumn = ctx.findColumn(match[1], { types: ["number"] });
  if (!aggregateColumn) return;

  const groupColumns = ctx.findColumnsInOrder(match[2], {
    types: ["string", "number", "date", "boolean"],
  });
  if (groupColumns.length === 0) return;

  acc.setGroup({
    type: "group",
    columns: groupColumns,
  });
  acc.setAggregate({
    type: "aggregate",
    column: aggregateColumn,
    fn: "sum",
    groupBy: groupColumns[0],
  });
};

const applyAggregateRule: PromptRule = (ctx, acc) => {
  const aggregateRegex =
    /\b(total|sum|average|avg|mean|min|max)\s+(?:of\s+)?(.+?)(?:\s+by\s+(.+?))?(?=$|,|\bwith\b|\bwhere\b|\bsort\b|\btop\b)/gi;
  let match = aggregateRegex.exec(ctx.prompt);

  while (match) {
    const fn = mapAggregateFn(match[1] ?? "");
    const column = ctx.findColumn(match[2] ?? "", { types: ["number"] });

    if (fn && column) {
      const groupedColumns = match[3]
        ? ctx.findColumnsInOrder(match[3], {
            types: ["string", "number", "date", "boolean"],
          })
        : [];
      if (groupedColumns.length > 0) {
        acc.setGroup({
          type: "group",
          columns: groupedColumns,
        });
      }

      const activeGroups = groupedColumns.length > 0 ? groupedColumns : acc.getGroupColumns();
      acc.setAggregate({
        type: "aggregate",
        column,
        fn,
        groupBy: activeGroups[0],
      });
    }

    match = aggregateRegex.exec(ctx.prompt);
  }
};

const applyNumericComparisonRule: PromptRule = (ctx, acc) => {
  const numberColumns = ctx.columns.filter((column) => column.type === "number");
  if (numberColumns.length === 0) return;

  const seen = new Set<string>();
  const addComparison = (
    column: string,
    operator: AIFilterAction["operator"],
    value: number,
  ) => {
    const key = `${column}::${operator}::${value}`;
    if (seen.has(key)) return;
    seen.add(key);
    acc.addFilter({
      type: "filter",
      column,
      operator,
      value,
    });
  };

  numberColumns.forEach((column) => {
    column.aliases.forEach((alias) => {
      const normalizedAlias = normalizePhrase(alias);
      if (!normalizedAlias) return;

      const symbolRegex = new RegExp(
        `\\b${escapeRegExp(normalizedAlias)}\\b\\s*(>=|<=|>|<|=)\\s*(-?\\d+(?:\\.\\d+)?)`,
        "gi",
      );
      let symbolMatch = symbolRegex.exec(ctx.prompt);

      while (symbolMatch) {
        const numericValue = Number(symbolMatch[2]);
        if (Number.isFinite(numericValue)) {
          addComparison(
            column.key,
            mapSymbolComparator(symbolMatch[1]),
            numericValue,
          );
        }
        symbolMatch = symbolRegex.exec(ctx.prompt);
      }

      const wordRegex = new RegExp(
        `\\b${escapeRegExp(normalizedAlias)}\\b\\s+(greater\\s+than\\s+or\\s+equal\\s+to|less\\s+than\\s+or\\s+equal\\s+to|greater\\s+than|less\\s+than|more\\s+than|fewer\\s+than|at\\s+least|at\\s+most|over|under|above|below)\\s*(-?\\d+(?:\\.\\d+)?)`,
        "gi",
      );
      let wordMatch = wordRegex.exec(ctx.prompt);

      while (wordMatch) {
        const numericValue = Number(wordMatch[2]);
        const operator = mapWordComparator(wordMatch[1]);
        if (Number.isFinite(numericValue) && operator) {
          addComparison(column.key, operator, numericValue);
        }
        wordMatch = wordRegex.exec(ctx.prompt);
      }
    });
  });
};

const applyFromRule: PromptRule = (ctx, acc) => {
  const match =
    /\bfrom\s+([a-z0-9][a-z0-9 ._-]*?)(?=$|,|\bwith\b|\bwhere\b|\band\b|\bthen\b|\bsort\b|\bgroup\b|\btop\b)/i.exec(
      ctx.prompt,
    );
  if (!match) return;

  const value = cleanFilterValue(match[1] ?? "");
  if (!value) return;

  const column = ctx.getPreferredFromColumn();
  if (!column) return;

  acc.addFilter({
    type: "filter",
    column,
    operator: "equals",
    value: getComparableValue(value),
  });
};

const applyStringContainsRule: PromptRule = (ctx, acc) => {
  const stringColumns = ctx.columns.filter((column) => column.type === "string");
  if (stringColumns.length === 0) return;

  stringColumns.forEach((column) => {
    column.aliases.forEach((alias) => {
      const normalizedAlias = normalizePhrase(alias);
      if (!normalizedAlias) return;

      const regex = new RegExp(
        `\\b${escapeRegExp(normalizedAlias)}\\b\\s+contains\\s+["']?([^,"']+?)["']?(?=$|,|\\bwith\\b|\\bwhere\\b|\\band\\b|\\bthen\\b|\\bsort\\b|\\bgroup\\b|\\btop\\b)`,
        "i",
      );
      const match = regex.exec(ctx.prompt);
      if (!match) return;

      const value = cleanFilterValue(match[1] ?? "");
      if (!value) return;
      acc.addFilter({
        type: "filter",
        column: column.key,
        operator: "contains",
        value,
      });
    });
  });
};

const applyStringEqualsRule: PromptRule = (ctx, acc) => {
  const stringColumns = ctx.columns.filter((column) => column.type === "string");
  if (stringColumns.length === 0) return;

  stringColumns.forEach((column) => {
    column.aliases.forEach((alias) => {
      const normalizedAlias = normalizePhrase(alias);
      if (!normalizedAlias) return;

      const regex = new RegExp(
        `\\b${escapeRegExp(normalizedAlias)}\\b\\s*(?:=|is)\\s+["']?([^,"']+?)["']?(?=$|,|\\bwith\\b|\\bwhere\\b|\\band\\b|\\bthen\\b|\\bsort\\b|\\bgroup\\b|\\btop\\b)`,
        "i",
      );
      const match = regex.exec(ctx.prompt);
      if (!match) return;

      const value = cleanFilterValue(match[1] ?? "");
      if (!value) return;

      acc.addFilter({
        type: "filter",
        column: column.key,
        operator: "equals",
        value,
      });
    });
  });
};

export const DEFAULT_PROMPT_RULES: PromptRule[] = [
  applyTopRule,
  applyHighestLowestRule,
  applySortRule,
  applyGroupByRule,
  applyGroupMeasureRule,
  applyAggregateRule,
  applyNumericComparisonRule,
  applyFromRule,
  applyStringContainsRule,
  applyStringEqualsRule,
];
