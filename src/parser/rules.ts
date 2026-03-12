import type {
  GridAction,
  GridSchema,
  GridSchemaColumnType,
  Rule,
} from "../types/nlq";

const LOCATION_COLUMN_HINT = /(country|region|state|city|location|market|nation)/i;

type ColumnDescriptor = {
  key: string;
  type: GridSchemaColumnType;
  aliases: string[];
};

type ResolveColumnOptions = {
  types?: GridSchemaColumnType[];
};

const normalizeToken = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const normalizePhrase = (value: string): string =>
  value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const singularize = (value: string): string => {
  if (value.length <= 3) return value;
  if (value.endsWith("ies")) return `${value.slice(0, -3)}y`;
  if (value.endsWith("ses")) return value.slice(0, -2);
  if (value.endsWith("s")) return value.slice(0, -1);
  return value;
};

const uniq = (values: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  values.forEach((value) => {
    if (!value || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  });
  return result;
};

const buildAliases = (columnKey: string): string[] => {
  const phrase = normalizePhrase(columnKey);
  if (!phrase) return [];
  const compact = normalizeToken(columnKey);
  const tokens = phrase.split(" ").filter(Boolean);

  const aliases = [
    phrase,
    compact,
    ...tokens,
    ...tokens.map((token) => singularize(token)),
    ...tokens.map((token) => `${singularize(token)}s`),
    singularize(phrase.replace(/\s+/g, "")),
  ];

  return uniq(
    aliases
      .map((alias) =>
        alias.includes(" ") ? normalizePhrase(alias) : normalizeToken(alias),
      )
      .filter(Boolean),
  );
};

const buildColumns = (schema: GridSchema): ColumnDescriptor[] => {
  return schema.columns.map((column) => ({
    key: column.key,
    type: column.type,
    aliases: buildAliases(column.key),
  }));
};

const filterColumnsByType = (
  columns: ColumnDescriptor[],
  options?: ResolveColumnOptions,
): ColumnDescriptor[] => {
  if (!options?.types || options.types.length === 0) return columns;
  return columns.filter((column) => options.types?.includes(column.type));
};

const resolveColumnFromText = (
  value: string,
  schema: GridSchema,
  options?: ResolveColumnOptions,
): string | null => {
  const columns = filterColumnsByType(buildColumns(schema), options);
  if (columns.length === 0) return null;

  const phrase = normalizePhrase(value);
  const token = normalizeToken(value);
  if (!phrase && !token) return null;

  const direct = columns.find(
    (column) => normalizeToken(column.key) === token || column.key === value.trim(),
  );
  if (direct) return direct.key;

  if (token) {
    const byToken = columns.find((column) => column.aliases.includes(token));
    if (byToken) return byToken.key;
  }

  let winner: { key: string; aliasLength: number; index: number } | null = null;
  for (const column of columns) {
    for (const alias of column.aliases) {
      const candidate = alias;
      if (!candidate) continue;
      const haystack = alias.includes(" ") ? phrase : token;
      if (!haystack) continue;
      const index = haystack.indexOf(candidate);
      if (index === -1) continue;
      if (
        !winner ||
        index < winner.index ||
        (index === winner.index && candidate.length > winner.aliasLength)
      ) {
        winner = {
          key: column.key,
          aliasLength: candidate.length,
          index,
        };
      }
    }
  }

  if (!winner) return null;
  return winner.key;
};

const resolveColumnsFromList = (
  value: string,
  schema: GridSchema,
  options?: ResolveColumnOptions,
): string[] => {
  const normalized = value
    .replace(/\bthen\b/gi, ",")
    .replace(/\band\b/gi, ",");
  const parts = normalized
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const columns = uniq(
    parts
      .map((part) => resolveColumnFromText(part, schema, options))
      .filter((column): column is string => Boolean(column)),
  );

  if (columns.length > 0) return columns;

  const available = filterColumnsByType(buildColumns(schema), options);
  const phrase = normalizePhrase(value);
  if (!phrase) return [];

  const matches: Array<{ key: string; index: number; length: number }> = [];
  available.forEach((column) => {
    const phraseAlias = normalizePhrase(column.key);
    const index = phrase.indexOf(phraseAlias);
    if (index >= 0) {
      matches.push({
        key: column.key,
        index,
        length: phraseAlias.length,
      });
    }
  });

  matches.sort((left, right) => {
    if (left.index !== right.index) return left.index - right.index;
    return right.length - left.length;
  });

  return uniq(matches.map((match) => match.key));
};

const resolveFirstColumnByType = (
  schema: GridSchema,
  types: GridSchemaColumnType[],
): string | null => {
  const column = schema.columns.find((entry) => types.includes(entry.type));
  return column?.key ?? null;
};

const resolveLocationColumn = (schema: GridSchema): string | null => {
  const stringColumns = schema.columns.filter((column) => column.type === "string");
  const hinted = stringColumns.find((column) => LOCATION_COLUMN_HINT.test(column.key));
  return hinted?.key ?? stringColumns[0]?.key ?? null;
};

const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = value ? Number(value) : fallback;
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.floor(parsed);
};

const LIMIT_RULE: Rule = {
  pattern: /\b(?:show|limit|take)\s+(\d+)\b/i,
  parse: (match) => {
    const count = toInt(match[1], 20);
    return [{ type: "limit", count }];
  },
};

const cleanValue = (value: string): string => {
  return value
    .trim()
    .replace(/^["']+/, "")
    .replace(/["']+$/, "")
    .replace(/[.,;:]+$/, "")
    .trim();
};

const TOP_N_RULE: Rule = {
  pattern: /top(?:\s+(\d+))?\s+.*by\s+([a-zA-Z0-9_. ]+)/i,
  parse: (match, schema) => {
    const column =
      resolveColumnFromText(match[2] ?? "", schema, { types: ["number", "date"] }) ??
      resolveFirstColumnByType(schema, ["number", "date"]);
    if (!column) return [];

    return [
      { type: "sort", column, direction: "desc" },
      { type: "limit", count: toInt(match[1], 10) },
    ];
  },
};

const SORT_BY_RULE: Rule = {
  pattern: /sort\s+by\s+([a-zA-Z0-9_.\s-]+)/i,
  parse: (match, schema) => {
    const clause = (match[1] ?? "").trim();
    if (!clause) return [];

    const direction: "asc" | "desc" = /\b(highest|desc|descending)\b/i.test(
      clause,
    )
      ? "desc"
      : /\b(lowest|asc|ascending)\b/i.test(clause)
        ? "asc"
        : "asc";

    const cleaned = clause.replace(
      /\b(highest|lowest|desc|descending|asc|ascending)\b/gi,
      " ",
    );
    const column =
      resolveColumnFromText(cleaned, schema) ??
      resolveColumnFromText(clause, schema);
    if (!column) return [];

    return [{ type: "sort", column, direction }];
  },
};

const HIGHEST_RULE: Rule = {
  pattern: /highest\s+([a-zA-Z0-9_. ]+)/i,
  parse: (match, schema) => {
    const column =
      resolveColumnFromText(match[1] ?? "", schema, { types: ["number", "date"] }) ??
      resolveFirstColumnByType(schema, ["number", "date"]);
    if (!column) return [];
    return [{ type: "sort", column, direction: "desc" }];
  },
};

const LOWEST_RULE: Rule = {
  pattern: /lowest\s+([a-zA-Z0-9_. ]+)/i,
  parse: (match, schema) => {
    const column =
      resolveColumnFromText(match[1] ?? "", schema, { types: ["number", "date"] }) ??
      resolveFirstColumnByType(schema, ["number", "date"]);
    if (!column) return [];
    return [{ type: "sort", column, direction: "asc" }];
  },
};

const FILTER_FROM_RULE: Rule = {
  pattern:
    /([a-zA-Z0-9_.]+)\s+from\s+([a-zA-Z0-9 ._-]+?)(?=$|\bwith\b|\band\b)/i,
  parse: (match, schema) => {
    const explicitColumn = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["string"],
    });
    const locationColumn = resolveLocationColumn(schema);
    const column =
      explicitColumn && LOCATION_COLUMN_HINT.test(explicitColumn)
        ? explicitColumn
        : locationColumn ?? explicitColumn;
    const value = cleanValue(match[2] ?? "");
    if (!column || !value) return [];

    return [{ type: "filter", column, operator: "equals", value }];
  },
};

const NUMERIC_GTE_RULE: Rule = {
  pattern: /([a-zA-Z0-9_.]+)\s*>=\s*(-?\d+(?:\.\d+)?)/i,
  parse: (match, schema) => {
    const column = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number", "date"],
    });
    const value = Number(match[2]);
    if (!column || !Number.isFinite(value)) return [];
    return [{ type: "filter", column, operator: ">=", value }];
  },
};

const NUMERIC_LTE_RULE: Rule = {
  pattern: /([a-zA-Z0-9_.]+)\s*<=\s*(-?\d+(?:\.\d+)?)/i,
  parse: (match, schema) => {
    const column = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number", "date"],
    });
    const value = Number(match[2]);
    if (!column || !Number.isFinite(value)) return [];
    return [{ type: "filter", column, operator: "<=", value }];
  },
};

const NUMERIC_GT_RULE: Rule = {
  pattern: /([a-zA-Z0-9_.]+)\s*>\s*(-?\d+(?:\.\d+)?)/i,
  parse: (match, schema) => {
    const column = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number", "date"],
    });
    const value = Number(match[2]);
    if (!column || !Number.isFinite(value)) return [];
    return [{ type: "filter", column, operator: ">", value }];
  },
};

const NUMERIC_LT_RULE: Rule = {
  pattern: /([a-zA-Z0-9_.]+)\s*<\s*(-?\d+(?:\.\d+)?)/i,
  parse: (match, schema) => {
    const column = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number", "date"],
    });
    const value = Number(match[2]);
    if (!column || !Number.isFinite(value)) return [];
    return [{ type: "filter", column, operator: "<", value }];
  },
};

const GROUP_MEASURE_RULE: Rule = {
  pattern:
    /group\s+([a-zA-Z0-9_. ]+)\s+by\s+([a-zA-Z0-9_. ,]+(?:\s+then\s+[a-zA-Z0-9_. ,]+)*)/i,
  parse: (match, schema) => {
    const measure = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number"],
    });
    const groupColumns = resolveColumnsFromList(match[2] ?? "", schema);
    if (!measure || groupColumns.length === 0) return [];

    return [
      { type: "group", columns: groupColumns },
      {
        type: "aggregate",
        column: measure,
        fn: "sum",
        groupBy: groupColumns[0],
      },
    ];
  },
};

const GROUP_BY_THEN_RULE: Rule = {
  pattern: /group\s+by\s+([a-zA-Z0-9_. ]+)\s+then\s+([a-zA-Z0-9_. ]+)/i,
  parse: (match, schema) => {
    const columns = resolveColumnsFromList(
      `${match[1] ?? ""},${match[2] ?? ""}`,
      schema,
    );
    if (columns.length === 0) return [];
    return [{ type: "group", columns }];
  },
};

const GROUP_BY_RULE: Rule = {
  pattern: /group\s+by\s+([a-zA-Z0-9_. ,]+(?:\s+then\s+[a-zA-Z0-9_. ,]+)*)/i,
  parse: (match, schema) => {
    const columns = resolveColumnsFromList(match[1] ?? "", schema);
    if (columns.length === 0) return [];
    return [{ type: "group", columns }];
  },
};

const TOTAL_BY_RULE: Rule = {
  pattern: /total\s+([a-zA-Z0-9_. ]+)\s+by\s+([a-zA-Z0-9_. ,]+(?:\s+then\s+[a-zA-Z0-9_. ,]+)*)/i,
  parse: (match, schema) => {
    const column = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number"],
    });
    const groupColumns = resolveColumnsFromList(match[2] ?? "", schema);
    if (!column || groupColumns.length === 0) return [];

    return [
      { type: "group", columns: groupColumns },
      { type: "aggregate", column, fn: "sum", groupBy: groupColumns[0] },
    ];
  },
};

const AVERAGE_BY_RULE: Rule = {
  pattern:
    /average\s+([a-zA-Z0-9_. ]+)\s+by\s+([a-zA-Z0-9_. ,]+(?:\s+then\s+[a-zA-Z0-9_. ,]+)*)/i,
  parse: (match, schema) => {
    const column = resolveColumnFromText(match[1] ?? "", schema, {
      types: ["number"],
    });
    const groupColumns = resolveColumnsFromList(match[2] ?? "", schema);
    if (!column || groupColumns.length === 0) return [];

    return [
      { type: "group", columns: groupColumns },
      { type: "aggregate", column, fn: "avg", groupBy: groupColumns[0] },
    ];
  },
};

export const DEFAULT_PROMPT_RULES: Rule[] = [
  TOP_N_RULE,
  LIMIT_RULE,
  GROUP_MEASURE_RULE,
  TOTAL_BY_RULE,
  AVERAGE_BY_RULE,
  GROUP_BY_THEN_RULE,
  GROUP_BY_RULE,
  SORT_BY_RULE,
  HIGHEST_RULE,
  LOWEST_RULE,
  FILTER_FROM_RULE,
  NUMERIC_GTE_RULE,
  NUMERIC_LTE_RULE,
  NUMERIC_GT_RULE,
  NUMERIC_LT_RULE,
];

export type PromptRule = Rule;
export type PromptRuleContext = {
  prompt: string;
  schema: GridSchema;
  resolveColumn: (
    text: string,
    options?: ResolveColumnOptions,
  ) => string | null;
  resolveColumns: (
    text: string,
    options?: ResolveColumnOptions,
  ) => string[];
};
export type PromptRuleAccumulator = {
  actions: GridAction[];
  feedback: string[];
};

export const createPromptRuleContext = (
  prompt: string,
  schema: GridSchema,
): PromptRuleContext => {
  return {
    prompt,
    schema,
    resolveColumn: (text, options) =>
      resolveColumnFromText(text, schema, options),
    resolveColumns: (text, options) => resolveColumnsFromList(text, schema, options),
  };
};
