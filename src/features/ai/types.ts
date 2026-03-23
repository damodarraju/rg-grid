import type { Column } from "../../components/advancedTable";

export type SearchMode = "standard" | "ai";

export type AISearchStatus = "idle" | "running" | "success" | "error";

export type AISearchModelOption = {
  id: string;
  label: string;
  description?: string;
};

export type AISearchGroupedMetricValue = number | string | null;

export type AISearchGroupedMetric = {
  key: string;
  label: string;
  value: AISearchGroupedMetricValue;
  format?: "number" | "currency" | "percent" | "string";
};

export type AISearchGroupedRow = {
  key: string;
  label?: string;
  count?: number;
  metrics?: AISearchGroupedMetric[];
};

export type AISearchGroupedSection = {
  groupBy: string;
  title?: string;
  rows: AISearchGroupedRow[];
};

export type AISearchUiHints = {
  presentation?: "table" | "tree-group" | "pivot";
  groupBy?: string;
  groupByLevels?: string[];
  sortBy?: string;
  sortDirection?: "asc" | "desc";
  limit?: number;
  topNPerGroup?: number;
  includeGrandTotal?: boolean;
  expandGroups?: boolean;
  showGroupedMetricsPanel?: boolean;
};

export type AIQueryPlanIntent =
  | "explore"
  | "filter"
  | "group"
  | "rank"
  | "aggregate";

export type AIQueryPlanFilterOperator =
  | "eq"
  | "neq"
  | "contains"
  | "startsWith"
  | "endsWith"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in";

export type AIQueryPlanFilter = {
  column: string;
  operator: AIQueryPlanFilterOperator;
  value: unknown;
};

export type AIQueryPlanMetricAggregate =
  | "sum"
  | "avg"
  | "min"
  | "max"
  | "count";

export type AIQueryPlanMetricFormat =
  | "auto"
  | "number"
  | "currency"
  | "percent"
  | "string";

export type AIQueryPlanMetric = {
  column: string;
  aggregate: AIQueryPlanMetricAggregate;
  label?: string;
  format?: AIQueryPlanMetricFormat;
};

export type AIQueryPlanDateBucketUnit =
  | "day"
  | "week"
  | "month"
  | "quarter"
  | "year";

export type AIQueryPlanDateBucket = {
  column: string;
  unit: AIQueryPlanDateBucketUnit;
  label?: string;
};

export type AIQueryPlanSort = {
  column: string;
  direction?: "asc" | "desc";
};

export type AIQueryPlan = {
  version?: number;
  intent?: AIQueryPlanIntent;
  presentation?: "auto" | "table" | "tree-group" | "pivot";
  groupBy?: string[];
  filters?: AIQueryPlanFilter[];
  metrics?: AIQueryPlanMetric[];
  dateBuckets?: AIQueryPlanDateBucket[];
  sort?: AIQueryPlanSort;
  limit?: number;
  topNPerGroup?: number;
  includeGrandTotal?: boolean;
};

export type AISearchResult = {
  summary?: string;
  explanation?: string;
  insights?: string[];
  groupedMetrics?: AISearchGroupedSection[];
  matchedRowIds?: Array<string | number>;
  plan?: AIQueryPlan;
  ui?: AISearchUiHints;
  metadata?: Record<string, unknown>;
};

export type AISearchRequest<T> = {
  query: string;
  model: string;
  rows: T[];
  columns: Column<T>[];
  getRowId: (row: T, index: number) => string | number;
  getValue: (row: T, columnKey: string) => unknown;
  metadata?: Record<string, unknown>;
};

export type AISearchExecutor<T> = (
  request: AISearchRequest<T>,
) => Promise<AISearchResult> | AISearchResult;

export type AISearchPlanValidatorContext = {
  columns: Array<{ key: string; label: string }>;
};

export type AISearchPlanValidationResult = {
  plan: AIQueryPlan | null;
  errors: string[];
};

export type AISearchPlanValidator = (
  plan: unknown,
  context: AISearchPlanValidatorContext,
) => AISearchPlanValidationResult;

export type AISearchPlanExecutionContext<T> = {
  request: AISearchRequest<T>;
  baseResult: AISearchResult;
};

export type AISearchPlanExecutor<T> = (
  plan: AIQueryPlan,
  context: AISearchPlanExecutionContext<T>,
) => AISearchResult;

export type StandardSearchMatcherContext<T> = {
  columns: Column<T>[];
  getValue: (row: T, columnKey: string) => unknown;
};

export type StandardSearchMatcher<T> = (
  row: T,
  query: string,
  context: StandardSearchMatcherContext<T>,
) => boolean;

export type AISearchState = {
  status: AISearchStatus;
  query: string;
  model: string;
  result: AISearchResult | null;
  error: string | null;
  lastCompletedAt?: number;
};

export type AISearchConfig<T> = {
  enabled?: boolean;
  models?: AISearchModelOption[];
  defaultModel?: string;
  executor?: AISearchExecutor<T>;
  requestMode?: "full-data" | "plan-only";
  maxContextRows?: number;
  enablePlanExecution?: boolean;
  planValidator?: AISearchPlanValidator;
  planExecutor?: AISearchPlanExecutor<T>;
  onPlanValidationError?: (
    errors: string[],
    request: AISearchRequest<T>,
  ) => void;
  placeholder?: string;
  placeholderPrompts?: string[];
  placeholderIntervalMs?: number;
  runButtonLabel?: string;
  emptyQueryMessage?: string;
  applyRowFilter?: boolean;
  onResult?: (result: AISearchResult, request: AISearchRequest<T>) => void;
  onError?: (error: string, request: AISearchRequest<T>) => void;
};

export type SearchConfig<T> = {
  enabled?: boolean;
  showToolbar?: boolean;
  defaultMode?: SearchMode;
  allowModeToggle?: boolean;
  standardPlaceholder?: string;
  aiPlaceholder?: string;
  standard?: {
    matcher?: StandardSearchMatcher<T>;
    query?: string;
    onQueryChange?: (query: string) => void;
  };
  ai?: AISearchConfig<T>;
};

export type AISearchFeaturePluginApi = {
  getStatus: () => AISearchStatus;
  getResult: () => AISearchResult | null;
  getError: () => string | null;
  getFilteredCount: () => number;
  getTotalCount: () => number;
};

export type AISearchFeaturePluginOptions = {
  mode: SearchMode;
  enabled: boolean;
  status: AISearchStatus;
  result: AISearchResult | null;
  error: string | null;
  applyRowFilter: boolean;
};
