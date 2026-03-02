import { useMemo, useRef } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import { defaultGetValue } from "../utils/objectAccess";
import type { CoreRow, FeaturePlugin, ViewRow } from "../../plugins/types";

export type ChartType = "bar" | "line" | "pie";
export type ChartAggregate = "sum" | "count" | "avg";

export type ChartDataRequest = {
  type: ChartType;
  xKey: string;
  yKey?: string;
  aggregate?: ChartAggregate;
};

export type ChartPoint = {
  key: string;
  label: string;
  value: number;
  count: number;
  sum: number;
  avg: number;
};

export type ChartData = {
  type: ChartType;
  xKey: string;
  yKey?: string;
  aggregate: ChartAggregate;
  totalRows: number;
  points: ChartPoint[];
};

export type ServerAggregationConfig = {
  endpoint: string;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  fetcher?: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Promise<Response>;
  mapResponse?: (
    payload: unknown,
    request: ChartDataRequest & { aggregate: ChartAggregate },
  ) => ChartData;
};

export type ChartsConfig = {
  enabled?: boolean;
  defaultChart?: ChartDataRequest;
  serverAggregation?: ServerAggregationConfig;
};

export type ChartsPluginApi = {
  generateChartData: (config: ChartDataRequest) => ChartData;
  generateDefaultChartData: () => ChartData | null;
  generateChartDataAsync: (config: ChartDataRequest) => Promise<ChartData>;
};

type GroupBucket = {
  key: string;
  label: string;
  count: number;
  sum: number;
  numericCount: number;
};

type BuildChartDataArgs<T> = {
  rows: ViewRow<T>[];
  config: ChartDataRequest & { aggregate: ChartAggregate };
  getValue: (row: T, columnKey: string) => unknown;
};

type ChartsPluginOptions<T> = {
  enabled?: boolean;
  defaultChart?: ChartDataRequest;
  getValue?: (row: T, columnKey: string) => unknown;
  serverAggregation?: ServerAggregationConfig;
};

const resolveAggregate = (
  aggregate: ChartAggregate | undefined,
  yKey: string | undefined,
): ChartAggregate => {
  if (aggregate) {
    if ((aggregate === "sum" || aggregate === "avg") && !yKey) {
      return "count";
    }
    return aggregate;
  }

  if (!yKey) return "count";
  return "sum";
};

const toViewRows = <T,>(rows: CoreRow<T>[]): ViewRow<T>[] => {
  return rows.map((row) => {
    const depthValue = row.meta.depth;
    const depth = typeof depthValue === "number" ? depthValue : undefined;
    return {
      id: row.id,
      original: row.original,
      depth,
      visible: true,
      meta: { ...row.meta },
    };
  });
};

const normalizeGroupKey = (value: unknown): string => {
  if (value === null || value === undefined) return "(empty)";
  if (value instanceof Date) return value.toISOString();
  const asString = String(value);
  return asString.length > 0 ? asString : "(empty)";
};

const toNumericValue = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

export const buildChartDataFromViewRows = <T,>({
  rows,
  config,
  getValue,
}: BuildChartDataArgs<T>): ChartData => {
  const buckets = new Map<string, GroupBucket>();

  rows.forEach((row) => {
    const xValue = getValue(row.original, config.xKey);
    const bucketKey = normalizeGroupKey(xValue);
    const existing = buckets.get(bucketKey);
    const bucket: GroupBucket = existing ?? {
      key: bucketKey,
      label: bucketKey,
      count: 0,
      sum: 0,
      numericCount: 0,
    };

    bucket.count += 1;

    if (config.aggregate !== "count" && config.yKey) {
      const yValue = getValue(row.original, config.yKey);
      const numeric = toNumericValue(yValue);
      if (numeric !== null) {
        bucket.sum += numeric;
        bucket.numericCount += 1;
      }
    }

    buckets.set(bucketKey, bucket);
  });

  const points: ChartPoint[] = Array.from(buckets.values()).map((bucket) => {
    const avg = bucket.numericCount > 0 ? bucket.sum / bucket.numericCount : 0;
    const value =
      config.aggregate === "count"
        ? bucket.count
        : config.aggregate === "avg"
          ? avg
          : bucket.sum;

    return {
      key: bucket.key,
      label: bucket.label,
      value,
      count: bucket.count,
      sum: bucket.sum,
      avg,
    };
  });

  return {
    type: config.type,
    xKey: config.xKey,
    yKey: config.yKey,
    aggregate: config.aggregate,
    totalRows: rows.length,
    points,
  };
};

const withResolvedAggregate = (
  config: ChartDataRequest,
): ChartDataRequest & { aggregate: ChartAggregate } => {
  return {
    ...config,
    aggregate: resolveAggregate(config.aggregate, config.yKey),
  };
};

const emptyChartData = (
  config: ChartDataRequest & { aggregate: ChartAggregate },
): ChartData => ({
  type: config.type,
  xKey: config.xKey,
  yKey: config.yKey,
  aggregate: config.aggregate,
  totalRows: 0,
  points: [],
});

const createServerRequest = (
  endpoint: string,
  method: "GET" | "POST",
  headers: Record<string, string>,
  config: ChartDataRequest & { aggregate: ChartAggregate },
  rows: number,
): {
  url: string;
  init: RequestInit;
} => {
  if (method === "GET") {
    const params = new URLSearchParams({
      type: config.type,
      xKey: config.xKey,
      aggregate: config.aggregate,
      rowCount: String(rows),
    });
    if (config.yKey) {
      params.set("yKey", config.yKey);
    }
    const separator = endpoint.includes("?") ? "&" : "?";
    return {
      url: `${endpoint}${separator}${params.toString()}`,
      init: {
        method,
        headers,
      },
    };
  }

  return {
    url: endpoint,
    init: {
      method,
      headers,
      body: JSON.stringify({
        chart: config,
        rowCount: rows,
      }),
    },
  };
};

const hasDataPoints = (value: unknown): value is ChartPoint[] => {
  if (!Array.isArray(value)) return false;
  return value.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const candidate = entry as Record<string, unknown>;
    return (
      typeof candidate.key === "string" &&
      typeof candidate.label === "string" &&
      typeof candidate.value === "number" &&
      typeof candidate.count === "number" &&
      typeof candidate.sum === "number" &&
      typeof candidate.avg === "number"
    );
  });
};

const coerceServerPayload = (
  payload: unknown,
  config: ChartDataRequest & { aggregate: ChartAggregate },
  fallbackTotalRows: number,
): ChartData | null => {
  if (!payload || typeof payload !== "object") return null;

  const candidate = payload as Record<string, unknown>;
  const rawPoints = candidate.points;
  if (!hasDataPoints(rawPoints)) return null;

  const totalRows =
    typeof candidate.totalRows === "number" ? candidate.totalRows : fallbackTotalRows;
  const type = candidate.type;
  const chartType: ChartType =
    type === "bar" || type === "line" || type === "pie" ? type : config.type;
  const aggregate = candidate.aggregate;
  const resolvedAggregate: ChartAggregate =
    aggregate === "sum" || aggregate === "count" || aggregate === "avg"
      ? aggregate
      : config.aggregate;

  return {
    type: chartType,
    xKey: typeof candidate.xKey === "string" ? candidate.xKey : config.xKey,
    yKey: typeof candidate.yKey === "string" ? candidate.yKey : config.yKey,
    aggregate: resolvedAggregate,
    totalRows,
    points: rawPoints,
  };
};

export const useChartsFeaturePlugin = <T,>({
  enabled = false,
  defaultChart,
  getValue = defaultGetValue as (row: T, columnKey: string) => unknown,
  serverAggregation,
}: ChartsPluginOptions<T>): FeaturePlugin<T> => {
  const viewRowsRef = useRef<ViewRow<T>[]>([]);

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "charts",
      priority: FEATURE_PLUGIN_PRIORITY.charts,
      transformRows: (rows: CoreRow<T>[]) => {
        viewRowsRef.current = enabled ? toViewRows(rows) : [];
        return rows;
      },
      getPublicApi: (): ChartsPluginApi => ({
        generateChartData: (config: ChartDataRequest): ChartData => {
          const resolvedConfig = withResolvedAggregate(config);
          if (!enabled) return emptyChartData(resolvedConfig);
          return buildChartDataFromViewRows({
            rows: viewRowsRef.current,
            config: resolvedConfig,
            getValue,
          });
        },
        generateDefaultChartData: (): ChartData | null => {
          if (!defaultChart) return null;
          const resolvedConfig = withResolvedAggregate(defaultChart);
          if (!enabled) return emptyChartData(resolvedConfig);
          return buildChartDataFromViewRows({
            rows: viewRowsRef.current,
            config: resolvedConfig,
            getValue,
          });
        },
        generateChartDataAsync: async (
          config: ChartDataRequest,
        ): Promise<ChartData> => {
          const resolvedConfig = withResolvedAggregate(config);
          if (!enabled) return emptyChartData(resolvedConfig);

          if (!serverAggregation) {
            return buildChartDataFromViewRows({
              rows: viewRowsRef.current,
              config: resolvedConfig,
              getValue,
            });
          }

          const fetcher =
            serverAggregation.fetcher ??
            (typeof fetch === "function" ? fetch.bind(globalThis) : undefined);

          if (!fetcher) {
            throw new Error(
              "ChartsPlugin server aggregation requires a fetcher in this environment.",
            );
          }

          const method = serverAggregation.method ?? "POST";
          const headers: Record<string, string> = {
            "Content-Type": "application/json",
            ...(serverAggregation.headers ?? {}),
          };
          const request = createServerRequest(
            serverAggregation.endpoint,
            method,
            headers,
            resolvedConfig,
            viewRowsRef.current.length,
          );

          const response = await fetcher(request.url, request.init);
          if (!response.ok) {
            throw new Error(
              `ChartsPlugin server aggregation failed with status ${response.status}.`,
            );
          }

          const payload = (await response.json()) as unknown;
          if (serverAggregation.mapResponse) {
            return serverAggregation.mapResponse(payload, resolvedConfig);
          }

          const parsed = coerceServerPayload(
            payload,
            resolvedConfig,
            viewRowsRef.current.length,
          );
          if (!parsed) {
            throw new Error(
              "ChartsPlugin server aggregation payload is invalid. Provide mapResponse to parse custom payloads.",
            );
          }
          return parsed;
        },
      }),
    }),
    [defaultChart, enabled, getValue, serverAggregation],
  );
};
