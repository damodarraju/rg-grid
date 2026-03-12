import type { GridSchemaColumn } from "../grid/columnManager";
import type { GridRow } from "../grid/rowModel";
import {
  createDefaultProviderManager,
  type AIProviderName,
  type ProviderManager,
} from "../ai/providerManager";

export type ColumnExplanation = {
  column: string;
  type: GridSchemaColumn["type"];
  summary: string;
};

export type BreakdownRow = {
  key: string;
  value: number;
};

export type CandidateBreakdown = {
  id: string;
  dimension: string;
  metric: string | null;
  agg: "count" | "sum" | "avg";
  rows: BreakdownRow[];
};

export type DatasetColumnProfile = {
  column: string;
  type: GridSchemaColumn["type"];
  nonNullCount: number;
  nullCount: number;
  uniqueCount?: number;
  stats?: { min: number; max: number; avg: number; sum: number };
  topValues?: Array<{ value: string; count: number }>;
};

export type DatasetSummary = {
  totalRows: number;
  columns: DatasetColumnProfile[];
  candidateBreakdowns: CandidateBreakdown[];
};

export type DatasetKeyMetric = {
  label: string;
  stat: "rowCount" | "sum" | "avg" | "min" | "max";
  column?: string;
};

export type DatasetHighlight = {
  title: string;
  breakdownId: string;
  topN?: number;
  note?: string;
};

export type DatasetExplanation = {
  overview: string[];
  columns: ColumnExplanation[];
  summary: DatasetSummary;
  analysis: string[];
  keyMetrics?: DatasetKeyMetric[];
  highlights?: DatasetHighlight[];
  recommendedQuestions?: string[];
  caveats?: string[];
  source: "deterministic" | "ai";
  modelOutput?: string | null;
};

export type ExplainDatasetOptions = {
  provider?: AIProviderName;
  providerManager?: ProviderManager;
  maxInsights?: number;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const summarizeNumericColumn = (rows: GridRow[], column: string): string => {
  const values = rows
    .map((row) => toNumber(row[column]))
    .filter((value): value is number => value !== null);

  if (values.length === 0) return "No numeric values found.";

  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
  return `min ${min.toLocaleString()}, max ${max.toLocaleString()}, avg ${avg.toFixed(2)}.`;
};

const summarizeStringColumn = (rows: GridRow[], column: string): string => {
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const key = String(row[column] ?? "(empty)");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  if (counts.size === 0) return "No values found.";

  const topValues = Array.from(counts.entries())
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([value, count]) => `${value} (${count})`)
    .join(", ");

  return `Top values: ${topValues}.`;
};

const toIdToken = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return "empty";
  return trimmed.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_:-]/g, "");
};

const createBreakdownId = (input: {
  agg: CandidateBreakdown["agg"];
  dimension: string;
  metric: string | null;
}): string => {
  return `bd_${input.agg}_${toIdToken(input.metric ?? "rows")}_${toIdToken(input.dimension)}`;
};

const aggregateCountByDimension = (
  rows: GridRow[],
  dimensionColumn: string,
): BreakdownRow[] => {
  const buckets = new Map<string, number>();

  rows.forEach((row) => {
    const key = String(row[dimensionColumn] ?? "(empty)");
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  });

  return Array.from(buckets.entries())
    .map(([key, count]) => ({ key, value: count }))
    .sort((left, right) => right.value - left.value);
};

const aggregateMetricByDimension = (
  rows: GridRow[],
  dimensionColumn: string,
  metricColumn: string,
): Array<{ key: string; sum: number; avg: number }> => {
  const buckets = new Map<string, { sum: number; count: number }>();

  rows.forEach((row) => {
    const key = String(row[dimensionColumn] ?? "(empty)");
    const metric = toNumber(row[metricColumn]);
    if (metric === null) return;
    const existing = buckets.get(key);
    if (existing) {
      existing.sum += metric;
      existing.count += 1;
      return;
    }
    buckets.set(key, { sum: metric, count: 1 });
  });

  return Array.from(buckets.entries()).map(([key, agg]) => ({
    key,
    sum: agg.sum,
    avg: agg.count > 0 ? agg.sum / agg.count : 0,
  }));
};

export const computeDatasetSummary = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): DatasetSummary => {
  const MAX_TOP_VALUES = 8;
  const MAX_BREAKDOWN_ROWS = 8;
  const MAX_DIMENSIONS = 5;
  const MAX_METRICS = 3;
  const MAX_BREAKDOWNS = 18;

  const columns: DatasetColumnProfile[] = schema.map((column) => {
    if (column.type === "number") {
      let sum = 0;
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      let nonNullCount = 0;

      rows.forEach((row) => {
        const value = toNumber(row[column.name]);
        if (value === null) return;
        nonNullCount += 1;
        sum += value;
        min = Math.min(min, value);
        max = Math.max(max, value);
      });

      const nullCount = rows.length - nonNullCount;
      if (nonNullCount === 0) {
        return {
          column: column.name,
          type: column.type,
          nonNullCount: 0,
          nullCount: rows.length,
        };
      }

      const avg = sum / nonNullCount;
      return {
        column: column.name,
        type: column.type,
        nonNullCount,
        nullCount,
        stats: { min, max, avg, sum },
      };
    }

    const counts = new Map<string, number>();
    let nonNullCount = 0;

    rows.forEach((row) => {
      const raw = row[column.name];
      if (raw === null || raw === undefined) return;
      nonNullCount += 1;
      const key = String(raw);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    const topValues = Array.from(counts.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, MAX_TOP_VALUES)
      .map(([value, count]) => ({ value, count }));

    return {
      column: column.name,
      type: column.type,
      nonNullCount,
      nullCount: rows.length - nonNullCount,
      uniqueCount: counts.size,
      topValues,
    };
  });

  const numericCandidates = columns
    .filter(
      (column): column is DatasetColumnProfile & { stats: NonNullable<DatasetColumnProfile["stats"]> } =>
        column.type === "number" && Boolean(column.stats),
    )
    .sort(
      (left, right) =>
        Math.abs((right.stats.sum ?? 0) as number) - Math.abs((left.stats.sum ?? 0) as number),
    )
    .slice(0, MAX_METRICS);

  const dimensionCandidates = columns
    .filter(
      (column): column is DatasetColumnProfile & { uniqueCount: number } =>
        column.type !== "number" &&
        typeof column.uniqueCount === "number" &&
        column.uniqueCount >= 2 &&
        column.uniqueCount <= 50,
    )
    .sort((left, right) => left.uniqueCount - right.uniqueCount)
    .slice(0, MAX_DIMENSIONS);

  const candidateBreakdowns: CandidateBreakdown[] = [];

  dimensionCandidates.forEach((dimension) => {
    const rowsByCount = aggregateCountByDimension(rows, dimension.column).slice(
      0,
      MAX_BREAKDOWN_ROWS,
    );
    if (rowsByCount.length === 0) return;

    candidateBreakdowns.push({
      id: createBreakdownId({
        agg: "count",
        dimension: dimension.column,
        metric: null,
      }),
      dimension: dimension.column,
      metric: null,
      agg: "count",
      rows: rowsByCount,
    });
  });

  const primaryMetric = numericCandidates[0]?.column ?? null;

  dimensionCandidates.forEach((dimension) => {
    numericCandidates.forEach((metric) => {
      const aggregates = aggregateMetricByDimension(rows, dimension.column, metric.column);
      if (aggregates.length === 0) return;

      const sumRows = [...aggregates]
        .sort((left, right) => right.sum - left.sum)
        .slice(0, MAX_BREAKDOWN_ROWS)
        .map((entry) => ({ key: entry.key, value: entry.sum }));

      if (sumRows.length > 0) {
        candidateBreakdowns.push({
          id: createBreakdownId({
            agg: "sum",
            dimension: dimension.column,
            metric: metric.column,
          }),
          dimension: dimension.column,
          metric: metric.column,
          agg: "sum",
          rows: sumRows,
        });
      }

      if (primaryMetric && metric.column === primaryMetric) {
        const avgRows = [...aggregates]
          .sort((left, right) => right.avg - left.avg)
          .slice(0, MAX_BREAKDOWN_ROWS)
          .map((entry) => ({ key: entry.key, value: entry.avg }));

        if (avgRows.length > 0) {
          candidateBreakdowns.push({
            id: createBreakdownId({
              agg: "avg",
              dimension: dimension.column,
              metric: metric.column,
            }),
            dimension: dimension.column,
            metric: metric.column,
            agg: "avg",
            rows: avgRows,
          });
        }
      }
    });
  });

  return {
    totalRows: rows.length,
    columns,
    candidateBreakdowns: candidateBreakdowns.slice(0, MAX_BREAKDOWNS),
  };
};

const buildDeterministicAnalysis = (summary: DatasetSummary): string[] => {
  const analysis: string[] = [];

  const numericColumns = summary.columns
    .filter(
      (column): column is DatasetColumnProfile & {
        stats: NonNullable<DatasetColumnProfile["stats"]>;
      } => column.type === "number" && Boolean(column.stats),
    )
    .sort((left, right) => Math.abs(right.stats.sum) - Math.abs(left.stats.sum));

  const topMetric = numericColumns[0];
  if (topMetric) {
    analysis.push(
      `${topMetric.column} ranges from ${topMetric.stats.min.toLocaleString()} to ${topMetric.stats.max.toLocaleString()} (avg ${topMetric.stats.avg.toFixed(2)}).`,
    );
  }

  const topCount = summary.candidateBreakdowns.find(
    (breakdown) => breakdown.agg === "count" && breakdown.rows.length > 0,
  );
  if (topCount) {
    const topValue = topCount.rows[0];
    analysis.push(
      `Most common ${topCount.dimension} is ${topValue.key} (${topValue.value.toLocaleString()} rows).`,
    );
  }

  if (analysis.length === 0) {
    analysis.push("No high-confidence pattern was found for the current dataset.");
  }

  return analysis;
};

export const explainDataset = (
  rows: GridRow[],
  schema: GridSchemaColumn[],
): DatasetExplanation => {
  const summary = computeDatasetSummary(rows, schema);

  const overview: string[] = [`Dataset contains ${summary.totalRows.toLocaleString()} rows.`];

  const numericColumns = summary.columns.filter(
    (column): column is DatasetColumnProfile & { stats: NonNullable<DatasetColumnProfile["stats"]> } =>
      column.type === "number" && Boolean(column.stats),
  );
  const categoricalColumns = summary.columns.filter(
    (column): column is DatasetColumnProfile & { uniqueCount: number } =>
      column.type !== "number" && typeof column.uniqueCount === "number",
  );

  if (numericColumns.length > 0) {
    overview.push(
      `Numeric columns: ${numericColumns
        .map((column) => column.column)
        .slice(0, 5)
        .join(", ")}.`,
    );
  }

  if (categoricalColumns.length > 0) {
    overview.push(
      `Categorical columns: ${categoricalColumns
        .map((column) => column.column)
        .slice(0, 5)
        .join(", ")}.`,
    );
  }

  const topCount = summary.candidateBreakdowns.find(
    (breakdown) => breakdown.agg === "count" && breakdown.rows.length > 0,
  );
  if (topCount) {
    overview.push(
      `Top ${topCount.dimension}: ${topCount.rows
        .slice(0, 3)
        .map((entry) => `${entry.key} (${entry.value.toLocaleString()})`)
        .join(", ")}.`,
    );
  }

  const columns = schema.map((column) => {
    if (column.type === "number") {
      return {
        column: column.name,
        type: column.type,
        summary: summarizeNumericColumn(rows, column.name),
      };
    }

    if (column.type === "string") {
      return {
        column: column.name,
        type: column.type,
        summary: summarizeStringColumn(rows, column.name),
      };
    }

    return {
      column: column.name,
      type: column.type,
      summary: "Summary not available for this column type.",
    };
  });

  return {
    overview,
    columns,
    summary,
    analysis: buildDeterministicAnalysis(summary),
    source: "deterministic",
    modelOutput: null,
  };
};

export const explainDatasetWithAI = async (
  rows: GridRow[],
  schema: GridSchemaColumn[],
  options: ExplainDatasetOptions = {},
): Promise<DatasetExplanation> => {
  const maxInsights = options.maxInsights ?? 5;
  const maxOverview = 5;
  const maxCaveats = 3;
  const maxQuestions = 4;
  const summary = computeDatasetSummary(rows, schema);

  if (rows.length === 0 || schema.length === 0) {
    throw new Error("No dataset rows available to explain.");
  }

  const manager = options.providerManager ?? createDefaultProviderManager();
  const provider = options.provider ?? manager.getActiveProvider();

  const sampleRows = rows.slice(0, 8).map((row) => {
    const sample: Record<string, unknown> = {};
    schema.forEach((column) => {
      const value = row[column.name];
      if (value === undefined) return;
      if (value instanceof Date) {
        sample[column.name] = value.toISOString();
        return;
      }
      if (typeof value === "string") {
        sample[column.name] = value.length > 80 ? `${value.slice(0, 77)}...` : value;
        return;
      }
      if (typeof value === "number" || typeof value === "boolean" || value === null) {
        sample[column.name] = value;
        return;
      }
      sample[column.name] = String(value).slice(0, 80);
    });
    return sample;
  });

  const request = {
    systemPrompt: [
      "You are the RG Grid dataset explanation engine.",
      "Return a single JSON object only (no markdown, no HTML).",
      "Do not invent columns, breakdown ids, or numbers. Use only the provided schema + dataset summary.",
      "Keep each bullet short (1 sentence).",
      "For highlights, only reference candidateBreakdowns by id (do not invent ids).",
      "For keyMetrics, use stat in {rowCount,sum,avg,min,max} and only reference numeric schema columns.",
      "Output shape:",
      "{",
      '  \"keyMetrics\": [{ \"label\": \"...\", \"stat\": \"rowCount|sum|avg|min|max\", \"column\": \"<numeric column optional>\" }],',
      '  \"highlights\": [{ \"title\": \"...\", \"breakdownId\": \"<candidateBreakdowns.id>\", \"note\": \"...\", \"topN\": 6 }],',
      '  \"overview\": [\"...\"],',
      '  \"analysis\": [\"...\"],',
      '  \"columns\": [{ \"column\": \"<schema column>\", \"summary\": \"...\" }],',
      '  \"recommendedQuestions\": [\"...\"] ,',
      '  \"caveats\": [\"...\"]',
      "}",
      `Limits: keyMetrics<=5, highlights<=4, overview<=${maxOverview}, analysis<=${maxInsights}, recommendedQuestions<=${maxQuestions}, caveats<=${maxCaveats}.`,
    ].join("\n"),
    userPrompt: [
      "Explain the following dataset for a business user.",
      "Context: This is the CURRENT VIEW of the grid (after filters).",
      `Schema: ${JSON.stringify(schema)}`,
      `Dataset summary: ${JSON.stringify(summary)}`,
      `Sample rows: ${JSON.stringify(sampleRows)}`,
      "Requirements:",
      "- keyMetrics: up to 5 quick metrics to show as chips (include rowCount, plus numeric sums/averages where relevant).",
      "- highlights: pick up to 3-4 items from candidateBreakdowns (reference by breakdownId) that best summarize the data.",
      "- overview: what this dataset represents + key totals/trends (no more than 5 bullets).",
      "- analysis: actionable takeaways that a business user would care about.",
      "- columns: 1 short sentence per column describing what it means.",
      "- recommendedQuestions: 4 executable follow-up queries for this schema (use words like group, filter, top, by).",
      "- caveats: data limitations or quality warnings if any.",
    ].join("\n"),
    schema,
  };

  const raw = await manager.complete(request, provider);

  const unwrapCodeBlock = (value: string): string => {
    const trimmed = value.trim();
    if (!trimmed.startsWith("```")) return trimmed;
    const firstBreak = trimmed.indexOf("\n");
    if (firstBreak < 0) return trimmed;
    const body = trimmed.slice(firstBreak + 1);
    const fenceEnd = body.lastIndexOf("```");
    return (fenceEnd >= 0 ? body.slice(0, fenceEnd) : body).trim();
  };

  const parseJsonObject = (value: string): Record<string, unknown> => {
    const cleaned = unwrapCodeBlock(value);
    try {
      const parsed = JSON.parse(cleaned) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // fallback below
    }

    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("AI response did not contain a JSON object.");
    }

    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("AI response JSON must be an object.");
    }
    return parsed as Record<string, unknown>;
  };

  const asStringArray = (value: unknown, max: number): string[] => {
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, max);
  };

  const schemaByLower = new Map<string, GridSchemaColumn>();
  schema.forEach((column) => {
    schemaByLower.set(column.name.trim().toLowerCase(), column);
  });

  const numericByLower = new Map<
    string,
    DatasetColumnProfile & { stats: NonNullable<DatasetColumnProfile["stats"]> }
  >();
  summary.columns.forEach((column) => {
    if (column.type !== "number" || !column.stats) return;
    numericByLower.set(column.column.trim().toLowerCase(), {
      ...(column as DatasetColumnProfile & {
        stats: NonNullable<DatasetColumnProfile["stats"]>;
      }),
    });
  });

  const breakdownById = new Map<string, CandidateBreakdown>();
  summary.candidateBreakdowns.forEach((breakdown) => {
    breakdownById.set(breakdown.id, breakdown);
  });

  const isRecord = (value: unknown): value is Record<string, unknown> =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

  const parseColumns = (value: unknown): ColumnExplanation[] => {
    if (!Array.isArray(value)) return [];
    const result: ColumnExplanation[] = [];
    const seen = new Set<string>();

    value.forEach((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return;
      const record = entry as Record<string, unknown>;
      if (typeof record.column !== "string") return;
      const normalized = record.column.trim().toLowerCase();
      if (!normalized) return;
      const schemaColumn = schemaByLower.get(normalized);
      if (!schemaColumn) return;
      if (seen.has(normalized)) return;
      const summaryText =
        typeof record.summary === "string" ? record.summary.trim() : "";
      if (!summaryText) return;
      seen.add(normalized);
      result.push({
        column: schemaColumn.name,
        type: schemaColumn.type,
        summary: summaryText,
      });
    });

    return result;
  };

  const parseKeyMetrics = (value: unknown): DatasetKeyMetric[] => {
    if (!Array.isArray(value)) return [];
    const result: DatasetKeyMetric[] = [];
    const seen = new Set<string>();

    value.forEach((entry) => {
      if (!isRecord(entry)) return;
      const label = typeof entry.label === "string" ? entry.label.trim() : "";
      if (!label) return;
      const statRaw = typeof entry.stat === "string" ? entry.stat.trim().toLowerCase() : "";
      const stat = statRaw === "rowcount" ? "rowCount" : statRaw;

      if (stat !== "rowCount" && stat !== "sum" && stat !== "avg" && stat !== "min" && stat !== "max") {
        return;
      }

      if (stat === "rowCount") {
        const key = `rowCount:${label.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);
        result.push({ label: label.slice(0, 48), stat: "rowCount" });
        return;
      }

      const rawColumn = typeof entry.column === "string" ? entry.column.trim() : "";
      if (!rawColumn) return;
      const resolved = schemaByLower.get(rawColumn.toLowerCase())?.name ?? null;
      if (!resolved) return;
      const numeric = numericByLower.get(resolved.toLowerCase());
      if (!numeric) return;

      const key = `${stat}:${resolved.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      result.push({
        label: label.slice(0, 48),
        stat: stat as DatasetKeyMetric["stat"],
        column: numeric.column,
      });
    });

    return result.slice(0, 5);
  };

  const parseHighlights = (value: unknown): DatasetHighlight[] => {
    if (!Array.isArray(value)) return [];
    const result: DatasetHighlight[] = [];
    const seen = new Set<string>();

    value.forEach((entry) => {
      if (!isRecord(entry)) return;
      const title = typeof entry.title === "string" ? entry.title.trim() : "";
      const breakdownId =
        typeof entry.breakdownId === "string" ? entry.breakdownId.trim() : "";
      if (!title || !breakdownId) return;
      if (!breakdownById.has(breakdownId)) return;
      if (seen.has(breakdownId)) return;
      seen.add(breakdownId);

      const topN =
        typeof entry.topN === "number" && Number.isFinite(entry.topN)
          ? Math.max(1, Math.min(10, Math.floor(entry.topN)))
          : undefined;
      const note =
        typeof entry.note === "string" ? entry.note.trim().slice(0, 180) : undefined;

      result.push({
        title: title.slice(0, 64),
        breakdownId,
        topN,
        note: note && note.length > 0 ? note : undefined,
      });
    });

    return result.slice(0, 4);
  };

  const parsed = parseJsonObject(raw);
  const overview = asStringArray(parsed.overview, maxOverview);
  const analysis = asStringArray(parsed.analysis ?? parsed.takeaways ?? parsed.insights, maxInsights);
  const columns = parseColumns(parsed.columns ?? parsed.columnSummaries ?? parsed.columnNotes);
  const keyMetrics = parseKeyMetrics(parsed.keyMetrics ?? parsed.metrics);
  const highlights = parseHighlights(parsed.highlights ?? parsed.breakdowns ?? parsed.cards);
  const recommendedQuestions = asStringArray(
    parsed.recommendedQuestions ?? parsed.questions,
    maxQuestions,
  );
  const caveats = asStringArray(parsed.caveats ?? parsed.warnings, maxCaveats);

  if (overview.length === 0 || analysis.length === 0) {
    throw new Error("AI returned an empty dataset explanation payload.");
  }

  return {
    overview,
    columns,
    summary,
    analysis,
    keyMetrics: keyMetrics.length > 0 ? keyMetrics : undefined,
    highlights: highlights.length > 0 ? highlights : undefined,
    recommendedQuestions,
    caveats,
    source: "ai",
    modelOutput: raw,
  };
};
