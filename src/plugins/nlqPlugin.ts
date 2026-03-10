import {
  resolveSchemaColumn,
  type GridSchemaColumn,
} from "../grid/columnManager";
import {
  mergeFollowUpCommands,
  type GridCommand,
  type GridCommandBatch,
} from "../grid/gridCommands";
import type { GridInstance, GridPlugin } from "../grid/pluginSystem";

export type NLQParseContext = {
  schema: GridSchemaColumn[];
  previousCommands?: GridCommandBatch;
};

export type NLQParseResult = {
  commands: GridCommand[];
  matchedRules: string[];
};

type AggregateFn = "sum" | "avg" | "count";

type ParsedAggregate = {
  fn: AggregateFn;
  column: string;
};

const normalize = (value: string): string => value.trim().toLowerCase();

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
    normalize(dimensionColumn ?? "") !== "customer" &&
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
  const dimensionColumn = findLikelyDimensionColumn(dimensionPhrase, schema);

  if (!metricColumn || !dimensionColumn) return [];

  return [
    { type: "group", column: dimensionColumn },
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
  const match = prompt.match(/\bgroup(?:ed)?\s+by\s+([a-z0-9_\s]+)/i);
  if (!match) return [];

  const column = findLikelyDimensionColumn(match[1], schema);
  if (!column) return [];

  return [{ type: "group", column }];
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

  const segmentColumn = findColumnByPhrase("segment", schema);
  if (segmentColumn) {
    if (/\benterprise\b/.test(normalizedPrompt)) {
      addFilter(segmentColumn, "Enterprise");
    }
    if (/\bmid[\s-]?market\b/.test(normalizedPrompt)) {
      addFilter(segmentColumn, "Mid-Market");
    }
    if (/\bsmb\b/.test(normalizedPrompt)) {
      addFilter(segmentColumn, "SMB");
    }
  }

  const channelColumn = findColumnByPhrase("channel", schema);
  if (channelColumn) {
    if (/\bdirect\b/.test(normalizedPrompt)) {
      addFilter(channelColumn, "Direct");
    }
    if (/\bpartner\b/.test(normalizedPrompt)) {
      addFilter(channelColumn, "Partner");
    }
    if (/\bself\s*-?\s*serve\b/.test(normalizedPrompt)) {
      addFilter(channelColumn, "Self-Serve");
    }
  }

  const productColumn = findColumnByPhrase("product", schema);
  if (productColumn) {
    if (/\bplatform\b/.test(normalizedPrompt)) {
      addFilter(productColumn, "Platform");
    }
    if (/\bpayments\b/.test(normalizedPrompt)) {
      addFilter(productColumn, "Payments");
    }
    if (/\bai\s+assistant\b/.test(normalizedPrompt)) {
      addFilter(productColumn, "AI Assistant");
    }
    if (/\bsecurity\b/.test(normalizedPrompt)) {
      addFilter(productColumn, "Security");
    }
  }

  const countryColumn = findColumnByPhrase("country", schema);
  if (countryColumn) {
    const countryPatterns: Array<{ pattern: RegExp; value: string }> = [
      { pattern: /\busa\b|\bunited states\b/, value: "USA" },
      { pattern: /\bgermany\b/, value: "Germany" },
      { pattern: /\bindia\b/, value: "India" },
      { pattern: /\buk\b|\bunited kingdom\b/, value: "UK" },
      { pattern: /\bjapan\b/, value: "Japan" },
      { pattern: /\bcanada\b/, value: "Canada" },
    ];

    countryPatterns.forEach((entry) => {
      if (entry.pattern.test(normalizedPrompt)) {
        addFilter(countryColumn, entry.value);
      }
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

const sanitizeCommandForSchema = (
  command: GridCommand,
  schema: GridSchemaColumn[],
): GridCommand | null => {
  if (command.type === "limit") {
    if (!Number.isFinite(command.value) || command.value <= 0) return null;
    return {
      ...command,
      value: Math.floor(command.value),
    };
  }

  const resolvedColumn = resolveSchemaColumn(command.column, schema);
  if (!resolvedColumn) return null;

  if (command.type === "sort") {
    if (command.direction !== "asc" && command.direction !== "desc") return null;
    return {
      ...command,
      column: resolvedColumn,
    };
  }

  if (command.type === "aggregate") {
    if (command.fn !== "sum" && command.fn !== "avg" && command.fn !== "count") {
      return null;
    }
    return {
      ...command,
      column: resolvedColumn,
    };
  }

  return {
    ...command,
    column: resolvedColumn,
  };
};

const sanitizeCommandsForSchema = (
  commands: GridCommandBatch,
  schema: GridSchemaColumn[],
): GridCommand[] => {
  return commands
    .map((command) => sanitizeCommandForSchema(command, schema))
    .filter((command): command is GridCommand => Boolean(command));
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

  const filterCommands = parseFilterRules(normalizedPrompt, context.schema);
  if (filterCommands.length > 0) {
    commands.push(...filterCommands);
    matchedRules.push("filter");
  }

  const deduped = dedupeCommands(commands);
  const sanitizedPrevious = sanitizeCommandsForSchema(
    context.previousCommands ?? [],
    context.schema,
  );
  const merged = mergeFollowUpCommands(sanitizedPrevious, deduped);
  const schemaAwareCommands = sanitizeCommandsForSchema(merged, context.schema);

  return {
    commands: schemaAwareCommands,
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
  const plugin: GridPlugin = {
    name: "nlqPlugin",
    install: (grid: GridInstance): void => {
      const api = createNLQPlugin();
      grid.setFeature<NLQPlugin>("nlqPlugin", api);
    },
  };

  return plugin;
};
