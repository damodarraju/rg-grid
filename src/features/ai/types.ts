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
  presentation?: "table" | "tree-group";
  groupBy?: string;
  groupByLevels?: string[];
  sortBy?: string;
  sortDirection?: "asc" | "desc";
  limit?: number;
  expandGroups?: boolean;
  showGroupedMetricsPanel?: boolean;
};

export type AISearchResult = {
  summary?: string;
  explanation?: string;
  insights?: string[];
  groupedMetrics?: AISearchGroupedSection[];
  matchedRowIds?: Array<string | number>;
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
};

export type AISearchExecutor<T> = (
  request: AISearchRequest<T>,
) => Promise<AISearchResult> | AISearchResult;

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
