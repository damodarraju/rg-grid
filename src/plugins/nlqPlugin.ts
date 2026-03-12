import {
  resolveSchemaColumn,
  type GridSchemaColumn,
} from "../grid/columnManager";
import {
  mergeFollowUpCommands,
  type GridCommand,
  type GridCommandBatch,
} from "../grid/gridCommands";
import type { GridPlugin } from "../grid/pluginSystem";

export type NLQParseContext = {
  schema: GridSchemaColumn[];
  previousCommands?: GridCommandBatch;
  valueHints?: NLQValueHint[];
};

export type NLQParseResult = {
  commands: GridCommand[];
  matchedRules: string[];
};

export type NLQValueHint = {
  column: string;
  values: string[];
};

export type BuildNLQValueHintsOptions = {
  /** Max number of rows to sample. Default: 200 */
  sampleSize?: number;
  /** Max values to retain per column. Default: 20 */
  maxValuesPerColumn?: number;
  /** Skip columns with too many distinct values in the sample. Default: 120 */
  maxUniqueValues?: number;
  /** Max number of columns to generate hints for. Default: 12 */
  maxColumns?: number;
};

type AggregateFn = "sum" | "avg" | "count";

type ParsedAggregate = {
  fn: AggregateFn;
  column: string;
};

const normalize = (value: string): string => value.trim().toLowerCase();

const normalizeForValueMatch = (value: string): string => {
  const normalized = value
    .toLowerCase()
    .replace(/['"]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ` ${normalized} `;
};

const isNumericToken = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^-?\d+(?:\.\d+)?$/.test(trimmed);
};

const safeStringValue = (raw: unknown): string | null => {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  if (text.length > 60) return null;
  return text;
};

export const buildNLQValueHints = (
  rows: Array<Record<string, unknown>>,
  schema: GridSchemaColumn[],
  options: BuildNLQValueHintsOptions = {},
): NLQValueHint[] => {
  const sampleSize = options.sampleSize ?? 200;
  const maxValuesPerColumn = options.maxValuesPerColumn ?? 20;
  const maxUniqueValues = options.maxUniqueValues ?? 120;
  const maxColumns = options.maxColumns ?? 12;

  const sample = rows.slice(0, Math.max(0, sampleSize));

  const candidateColumns = schema.filter(
    (column) => column.type !== "number" && column.type !== "boolean",
  );

  const hints: NLQValueHint[] = [];

  candidateColumns.forEach((column) => {
    const counts = new Map<string, number>();
    let tooManyUnique = false;

    sample.forEach((row) => {
      const value = safeStringValue(row[column.name]);
      if (!value) return;

      counts.set(value, (counts.get(value) ?? 0) + 1);
      if (counts.size > maxUniqueValues) {
        tooManyUnique = true;
      }
    });

    if (tooManyUnique || counts.size < 2) return;

    const values = Array.from(counts.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, maxValuesPerColumn)
      .map(([value]) => value);

    if (values.length < 2) return;

    hints.push({
      column: column.name,
      values,
    });
  });

  return hints.slice(0, maxColumns);
};

const splitIntoColumnPhrases = (phrase: string): string[] => {
  const normalized = phrase
    .replace(/[→➝⇢]/g, " then ")
    .replace(/->|=>/g, " then ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return [];

  return normalized
    .split(/\bthen\b|\band\b|,|&/gi)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) =>
      part
        .replace(/^(?:by|group(?:ed)?|and|then)\s+/i, "")
        .replace(/\s+(?:by|group(?:ed)?|and|then)$/i, "")
        .trim(),
    )
    .filter(Boolean);
};

const dedupeColumns = (columns: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  columns.forEach((column) => {
    const key = normalize(column);
    if (!key) return;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(column);
  });

  return result;
};

const parseDimensionColumns = (
  phrase: string,
  schema: GridSchemaColumn[],
): string[] => {
  if (!phrase.trim()) return [];

  const parts = splitIntoColumnPhrases(
    phrase
      .replace(/\b(show|plot|display|list|compare|where|with|for|only|sort|order|limit|top|bottom)\b.*$/i, "")
      .trim(),
  );

  const resolved: string[] = [];
  parts.forEach((part) => {
    const lastBy = part.split(/\bby\b/i).at(-1)?.trim() ?? part;
    const candidate = lastBy.replace(/[^a-z0-9_\s]/gi, " ").trim();
    const column = findLikelyDimensionColumn(candidate, schema);
    if (column) resolved.push(column);
  });

  return dedupeColumns(resolved);
};

const findColumnByPhrase = (
  phrase: string,
  schema: GridSchemaColumn[],
): string | null => {
  const direct = resolveSchemaColumn(phrase, schema);
  if (direct) return direct;

  const normalized = normalize(phrase).replace(/[^a-z0-9_\s]/g, " ");
  const compact = normalized.replace(/\s+/g, " ").trim();
  if (!compact) return null;

  const fuzzy = schema.find((column) => {
    const name = normalize(column.name);
    return compact.includes(name) || name.includes(compact);
  });

  return fuzzy ? fuzzy.name : null;
};

const findLikelyDimensionColumn = (
  phrase: string,
  schema: GridSchemaColumn[],
): string | null => {
  const resolved = findColumnByPhrase(phrase, schema);
  if (resolved) return resolved;

  const normalized = normalize(phrase);

  const heuristics: Array<{ pattern: RegExp; candidate: string }> = [
    { pattern: /\bcountr(?:y|ies)\b/, candidate: "country" },
    { pattern: /\bregion(?:s)?\b/, candidate: "region" },
    { pattern: /\bcustomer(?:s)?\b|\bclient(?:s)?\b|\baccount(?:s)?\b/, candidate: "customer" },
    { pattern: /\bsegment(?:s)?\b/, candidate: "segment" },
    { pattern: /\bchannel(?:s)?\b/, candidate: "channel" },
    { pattern: /\bproduct(?:s)?\b/, candidate: "product" },
    { pattern: /\bquarter(?:s)?\b|\bq[1-4]\b/, candidate: "quarter" },
    { pattern: /\byear(?:s)?\b|\b20\d{2}\b/, candidate: "year" },
  ];

  for (const heuristic of heuristics) {
    if (!heuristic.pattern.test(normalized)) continue;
    const candidate = findColumnByPhrase(heuristic.candidate, schema);
    if (candidate) return candidate;
  }

  const fuzzy = schema.find((column) => {
    if (column.type === "number") return false;
    return normalized.includes(normalize(column.name));
  });

  return fuzzy ? fuzzy.name : null;
};

const toFilterOperator = (operator: string): string => {
  const normalized = normalize(operator);
  if (normalized === "is" || normalized === "equals" || normalized === "=") {
    return "equals";
  }
  if (normalized === "!=") return "not_equals";
  return normalized;
};

const toAggregateFn = (raw: string): AggregateFn | null => {
  const normalized = normalize(raw);
  if (normalized === "sum" || normalized === "total") return "sum";
  if (normalized === "avg" || normalized === "average") return "avg";
  if (normalized === "count") return "count";
  return null;
};

const parseAggregateExpression = (
  phrase: string,
  schema: GridSchemaColumn[],
): ParsedAggregate | null => {
  const expression = phrase.trim();
  if (!expression) return null;

  const functionMatch = expression
    .toLowerCase()
    .match(/^(sum|avg|count|total|average)\(([^)]+)\)$/i);
  if (functionMatch) {
    const fn = toAggregateFn(functionMatch[1]);
    const column = findColumnByPhrase(functionMatch[2], schema);
    if (fn && column) {
      return { fn, column };
    }
  }

  const verbalMatch = expression
    .toLowerCase()
    .match(/\b(sum|total|avg|average|count)\s+(?:of\s+)?([a-z0-9_\s]+)/i);
  if (!verbalMatch) return null;

  const fn = toAggregateFn(verbalMatch[1]);
  const column = findColumnByPhrase(verbalMatch[2], schema);
  if (!fn || !column) return null;

  return { fn, column };
};

const parseTopBy = (
  prompt: string,
  schema: GridSchemaColumn[],
): { commands: GridCommand[]; matched: boolean } => {
  const match = prompt.match(
    /\b(top|highest|best|bottom|lowest|worst)\s*(\d+)?\s+([a-z0-9_\s]+?)\s+by\s+([a-z0-9_()\-\s]+)/i,
  );

  if (!match) {
    return { commands: [], matched: false };
  }

  const direction = /bottom|lowest|worst/i.test(match[1]) ? "asc" : "desc";
  const limit = Number(match[2] ?? "10");
  const dimensionPhrase = match[3];
  const metricPhrase = match[4];

  if (!Number.isFinite(limit) || limit <= 0) {
    return { commands: [], matched: false };
  }

  const parsedMetric = parseAggregateExpression(metricPhrase, schema);
  const metricColumn = parsedMetric?.column ?? findColumnByPhrase(metricPhrase, schema);
  if (!metricColumn) {
    return { commands: [], matched: false };
  }

  const dimensionColumn = findLikelyDimensionColumn(dimensionPhrase, schema);
  const shouldGroup =
    Boolean(dimensionColumn) &&
    (Boolean(parsedMetric) || normalize(dimensionColumn ?? "") !== normalize(metricColumn));

  if (shouldGroup && dimensionColumn) {
    return {
      commands: [
        { type: "group", column: dimensionColumn },
        {
          type: "aggregate",
          column: metricColumn,
          fn: parsedMetric?.fn ?? "sum",
        },
        {
          type: "sort",
          column: metricColumn,
          direction,
        },
        {
          type: "limit",
          value: Math.floor(limit),
        },
      ],
      matched: true,
    };
  }

  return {
    commands: [
      {
        type: "sort",
        column: metricColumn,
        direction,
      },
      {
        type: "limit",
        value: Math.floor(limit),
      },
    ],
    matched: true,
  };
};

const parseMetricByDimension = (
  prompt: string,
  schema: GridSchemaColumn[],
): GridCommand[] => {
  const match = prompt.match(
    /\b(?:show|plot|display|list|compare)?\s*([a-z0-9_()\-\s]+?)\s+by\s+([a-z0-9_\-\s]+)/i,
  );
  if (!match) return [];

  const metricPhrase = match[1];
  const dimensionPhrase = match[2];
  const parsedMetric = parseAggregateExpression(metricPhrase, schema);
  const metricColumn = parsedMetric?.column ?? findColumnByPhrase(metricPhrase, schema);
  const dimensionColumns = parseDimensionColumns(dimensionPhrase, schema);

  if (!metricColumn || dimensionColumns.length === 0) return [];

  const metricType = schema.find((column) => column.name === metricColumn)?.type ?? "unknown";
  if (!parsedMetric && metricType !== "number") {
    return [];
  }

  return [
    ...dimensionColumns.map((column) => ({ type: "group" as const, column })),
    {
      type: "aggregate",
      column: metricColumn,
      fn: parsedMetric?.fn ?? "sum",
    },
  ];
};

const parseSortRule = (prompt: string, schema: GridSchemaColumn[]): GridCommand[] => {
  const match = prompt.match(
    /\b(?:sort(?:ed)?(?:\s+by)?|order(?:ed)?\s+by)\s+([a-z0-9_\s]+?)\s+(asc|ascending|desc|descending)\b/i,
  );
  if (!match) return [];

  const column = findColumnByPhrase(match[1], schema);
  if (!column) return [];

  const direction = normalize(match[2]).startsWith("desc") ? "desc" : "asc";
  return [{ type: "sort", column, direction }];
};

const parseGroupRule = (prompt: string, schema: GridSchemaColumn[]): GridCommand[] => {
  const groupPattern =
    /\bgroup(?:ed)?\s*(?:by)?\s+([a-z0-9_().,\-\s→>]+?)(?=(?:\bgroup\b|\bshow\b|\bplot\b|\bdisplay\b|\blist\b|\bcompare\b|\bwhere\b|\bwith\b|\bfor\b|\bonly\b|\bsort\b|\border\b|\blimit\b|\btop\b|\bbottom\b|$))/gi;
  const matches = Array.from(prompt.matchAll(groupPattern));
  if (matches.length === 0) return [];

  const columns: string[] = [];
  matches.forEach((match) => {
    const phrase = match[1] ?? "";
    columns.push(...parseDimensionColumns(phrase, schema));
  });

  return dedupeColumns(columns).map((column) => ({ type: "group" as const, column }));
};

const parseAggregateRule = (
  prompt: string,
  schema: GridSchemaColumn[],
): GridCommand[] => {
  const parsed = parseAggregateExpression(prompt, schema);
  if (!parsed) return [];

  return [{
    type: "aggregate",
    column: parsed.column,
    fn: parsed.fn,
  }];
};

const parseLimitRule = (prompt: string): GridCommand[] => {
  const explicitLimitMatch = prompt.match(/\b(?:limit|show)\s+(\d+)\b/i);
  if (explicitLimitMatch) {
    const limit = Number(explicitLimitMatch[1]);
    if (!Number.isFinite(limit) || limit <= 0) return [];
    return [{ type: "limit", value: Math.floor(limit) }];
  }

  const topLimitMatch = prompt.match(/\b(?:top|bottom)\s+(\d+)\b/i);
  if (!topLimitMatch) return [];

  const limit = Number(topLimitMatch[1]);
  if (!Number.isFinite(limit) || limit <= 0) return [];

  return [{ type: "limit", value: Math.floor(limit) }];
};

const parseFilterRules = (
  prompt: string,
  schema: GridSchemaColumn[],
  valueHints?: NLQValueHint[],
): GridCommand[] => {
  const commands: GridCommand[] = [];

  const addFilter = (column: string | null, value: unknown, operator = "equals") => {
    if (!column) return;
    if (value === null || value === undefined) return;
    const trimmedValue = typeof value === "string" ? value.trim() : value;
    if (trimmedValue === "") return;
    commands.push({
      type: "filter",
      column,
      operator,
      value: trimmedValue,
    });
  };

  const explicitPattern =
    /(?:^|\b(?:where|with|and)\b)\s*([a-z0-9_\.\s]+?)\s*(>=|<=|!=|=|equals|is|contains|>|<)\s*['"]?([a-z0-9_\-.\s]+?)['"]?(?=\s*(?:\band\b|$))/gi;

  let explicitMatch: RegExpExecArray | null = explicitPattern.exec(prompt);
  while (explicitMatch) {
    const column = findColumnByPhrase(explicitMatch[1], schema);
    const operator = toFilterOperator(explicitMatch[2]);
    const value = explicitMatch[3].trim();
    addFilter(column, value, operator);
    explicitMatch = explicitPattern.exec(prompt);
  }

  const quarterColumn = findColumnByPhrase("quarter", schema);
  const quarterMatches = Array.from(prompt.matchAll(/\bq([1-4])\b/gi));
  if (quarterColumn && quarterMatches.length > 0) {
    const lastQuarter = quarterMatches[quarterMatches.length - 1][1];
    addFilter(quarterColumn, `Q${lastQuarter.toUpperCase()}`);
  }

  const yearColumn = findColumnByPhrase("year", schema);
  const yearMatches = Array.from(prompt.matchAll(/\b(20\d{2})\b/g));
  if (yearColumn && yearMatches.length > 0) {
    const lastYear = Number(yearMatches[yearMatches.length - 1][1]);
    if (Number.isFinite(lastYear)) {
      addFilter(yearColumn, lastYear);
    }
  }

  const normalizedPrompt = normalize(prompt);

  const shouldAttemptValueHints =
    /\b(?:only|where|with|for|in)\b/i.test(normalizedPrompt) ||
    /\bequals\b|\bis\b/i.test(normalizedPrompt);

  if (shouldAttemptValueHints && Array.isArray(valueHints) && valueHints.length > 0) {
    const filteredColumns = new Set(
      commands
        .filter((command): command is Extract<GridCommand, { type: "filter" }> => command.type === "filter")
        .map((command) => command.column.toLowerCase()),
    );

    const haystack = normalizeForValueMatch(prompt);
    const bestMatchByColumn = new Map<string, { value: string; score: number }>();

    valueHints.forEach((hint) => {
      const columnKey = hint.column.trim().toLowerCase();
      if (!columnKey || filteredColumns.has(columnKey)) return;

      hint.values.forEach((candidate) => {
        const value = candidate.trim();
        if (value.length < 2) return;
        if (isNumericToken(value)) return;

        const needle = normalizeForValueMatch(value);
        if (!needle.trim()) return;
        if (!haystack.includes(needle)) return;

        const score = needle.length;
        const existing = bestMatchByColumn.get(columnKey);
        if (!existing || score > existing.score) {
          bestMatchByColumn.set(columnKey, { value, score });
        }
      });
    });

    const matches = Array.from(bestMatchByColumn.entries())
      .map(([columnKey, match]) => ({ columnKey, ...match }))
      .sort((left, right) => right.score - left.score)
      .slice(0, 3);

    matches.forEach((match) => {
      const column = valueHints.find(
        (hint) => hint.column.trim().toLowerCase() === match.columnKey,
      )?.column;
      if (!column) return;
      addFilter(column, match.value, "equals");
    });
  }

  const dedupe = new Set<string>();
  return commands.filter((command) => {
    const key = JSON.stringify(command);
    if (dedupe.has(key)) return false;
    dedupe.add(key);
    return true;
  });
};

const dedupeCommands = (commands: GridCommand[]): GridCommand[] => {
  const seen = new Set<string>();
  const result: GridCommand[] = [];

  commands.forEach((command) => {
    const key = JSON.stringify(command);
    if (seen.has(key)) return;
    seen.add(key);
    result.push(command);
  });

  return result;
};

export const parseNLQPrompt = (
  prompt: string,
  context: NLQParseContext,
): NLQParseResult => {
  const normalizedPrompt = prompt.trim();
  if (!normalizedPrompt) {
    return { commands: [], matchedRules: [] };
  }

  const matchedRules: string[] = [];
  const commands: GridCommand[] = [];

  const topByResult = parseTopBy(normalizedPrompt, context.schema);
  if (topByResult.matched) {
    commands.push(...topByResult.commands);
    matchedRules.push("top_by");
  }

  if (!topByResult.matched) {
    const metricByCommands = parseMetricByDimension(normalizedPrompt, context.schema);
    if (metricByCommands.length > 0) {
      commands.push(...metricByCommands);
      matchedRules.push("metric_by_dimension");
    }
  }

  const sortCommands = parseSortRule(normalizedPrompt, context.schema);
  if (sortCommands.length > 0) {
    commands.push(...sortCommands);
    matchedRules.push("sort");
  }

  const groupCommands = parseGroupRule(normalizedPrompt, context.schema);
  if (groupCommands.length > 0) {
    commands.push(...groupCommands);
    matchedRules.push("group");
  }

  const aggregateCommands = parseAggregateRule(normalizedPrompt, context.schema);
  if (aggregateCommands.length > 0) {
    commands.push(...aggregateCommands);
    matchedRules.push("aggregate");
  }

  const limitCommands = parseLimitRule(normalizedPrompt);
  if (limitCommands.length > 0) {
    commands.push(...limitCommands);
    matchedRules.push("limit");
  }

  const filterCommands = parseFilterRules(normalizedPrompt, context.schema, context.valueHints);
  if (filterCommands.length > 0) {
    commands.push(...filterCommands);
    matchedRules.push("filter");
  }

  const deduped = dedupeCommands(commands);
  const merged = mergeFollowUpCommands(context.previousCommands ?? [], deduped);

  const wantsQuarterly =
    /\bqua(?:r)?terly\b/i.test(normalizedPrompt) ||
    /\bby\s+quarter\b/i.test(normalizedPrompt) ||
    /\bper\s+quarter\b/i.test(normalizedPrompt);

  const hasGroup = merged.some((command) => command.type === "group");
  const quarterColumn = wantsQuarterly ? findColumnByPhrase("quarter", context.schema) : null;
  const includesQuarter = Boolean(
    quarterColumn &&
      merged.some(
        (command) =>
          command.type === "group" &&
          command.column.toLowerCase() === quarterColumn.toLowerCase(),
      ),
  );

  let enhanced = merged;
  if (hasGroup && quarterColumn && !includesQuarter) {
    enhanced = [...enhanced, { type: "group", column: quarterColumn }];
  }

  const hasAggregate = enhanced.some((command) => command.type === "aggregate");
  const wantsResults =
    wantsQuarterly || /\bresult(s)?\b/i.test(normalizedPrompt) || /\bbreakdown\b/i.test(normalizedPrompt);

  if (hasGroup && !hasAggregate && wantsResults) {
    const numericColumns = context.schema
      .filter((column) => column.type === "number")
      .map((column) => column.name);

    const metricHaystack = normalizeForValueMatch(normalizedPrompt);
    const mentionedMetrics = numericColumns.filter((column) =>
      metricHaystack.includes(normalizeForValueMatch(column)),
    );

    const metricColumns =
      mentionedMetrics.length > 0
        ? mentionedMetrics.slice(0, 2)
        : numericColumns.slice(0, 1);

    if (metricColumns.length > 0) {
      enhanced = [
        ...enhanced,
        ...dedupeColumns(metricColumns).map((column) => ({
          type: "aggregate" as const,
          column,
          fn: "sum" as const,
        })),
      ];
    }
  }

  return {
    commands: enhanced,
    matchedRules,
  };
};

export type NLQPlugin = {
  name: "nlqPlugin";
  parse: (prompt: string, context: NLQParseContext) => NLQParseResult;
};

export const createNLQPlugin = (): NLQPlugin => {
  return {
    name: "nlqPlugin",
    parse: parseNLQPrompt,
  };
};

export const nlqPlugin = (): GridPlugin => {
  return {
    name: "nlqPlugin",
    install: (grid) => {
      const api = createNLQPlugin();
      grid.setFeature<NLQPlugin>("nlqPlugin", api);
    },
  };
};
