import React, {
  useState,
  useRef,
  useEffect,
  ReactElement,
  useCallback,
  useMemo,
  useImperativeHandle,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  X,
  ListFilter,
  Tally1,
  ChevronsRight,
  ChevronsLeft,
  SearchX,
  Sparkles,
  GripVertical,
  ChevronDown,
} from "lucide-react";
import PrimaryButton from "./button/primaryButton";
import { Input } from "./input";
import { createPortal } from "react-dom";
import RowsPerPageDropdown from "./rowsPerPage";
import { DarkLightModeSwitch } from "./darkLightModeSwitch";
import { useFeaturePipeline, sortFeaturePlugins } from "../hooks/useFeaturePipeline";
import {
  useFilteringFeaturePlugin,
  type ColumnFilters,
  type GlobalFilterMatcher,
} from "../features/filtering/useFilteringFeaturePlugin";
import {
  useSortingFeaturePlugin,
  type SortConfig,
} from "../features/sorting/useSortingFeaturePlugin";
import { usePaginationFeaturePlugin } from "../features/pagination/usePaginationFeaturePlugin";
import {
  useRowReorderFeaturePlugin,
  type RowReorderPluginApi,
} from "../features/reorder/useRowReorderFeaturePlugin";
import { useTreeFeaturePlugin } from "../features/tree/useTreeFeaturePlugin";
import type { TreeConfig, TreePluginApi } from "../features/tree/types";
import type { WorkflowPluginApi } from "../features/workflow/useWorkflowFeaturePlugin";
import type { Rule } from "../hooks/useGridRules";
import type { AuditLog, AuditConfig } from "../hooks/useAuditTrail";
import type { WorkflowConfig } from "../hooks/useWorkflow";
import type {
  FeaturePlugin,
  GridPlugin,
  CellRenderContext,
  DataChangeContext,
  CellRenderResult,
  GridApi,
} from "../plugins/types";
import { adaptLegacyPlugin, isLegacyGridPlugin } from "../plugins/legacyAdapter";
import { useRulesPlugin } from "../plugins/rulesPlugin";
import { useAuditPlugin } from "../plugins/auditPlugin";
import { useWorkflowPlugin } from "../plugins/workflowPlugin";
import { useAISearchFeaturePlugin } from "../features/ai/useAISearchFeaturePlugin";
import { useAISearchController } from "../features/ai/useAISearchController";
import type {
  AIQueryPlan,
  AIQueryPlanDateBucketUnit,
  AISearchFeaturePluginApi,
  AISearchGroupedMetric,
  AISearchModelOption,
  AISearchResult,
  SearchConfig,
  SearchMode,
} from "../features/ai/types";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  sortable?: boolean;
  resizable?: boolean;
  editable?: boolean;
  showFilter?: boolean;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  align?: "left" | "center" | "right";
  render?: (value: unknown, row: T) => React.ReactNode;
};

export type RGGridHandle = {
  getAuditLogs?: () => AuditLog[];
  clearAuditLogs?: () => void;
  getPlugin?: (name: string) => Record<string, unknown> | undefined;
};

export type RemoteDataSort = {
  key: string;
  direction: "asc" | "desc";
};

export type RemoteDataRequest = {
  page: number;
  pageSize: number | "all";
  sort?: RemoteDataSort;
  filters: ColumnFilters;
  globalFilter?: string;
  searchMode: SearchMode;
  aiQuery?: string;
  aiPlan?: AIQueryPlan;
};

export type RemoteDataResult<T> = {
  rows: T[];
  totalRows: number;
  metadata?: Record<string, unknown>;
};

export type RemoteDataSource<T> = {
  fetchRows: (
    request: RemoteDataRequest,
    context: { signal: AbortSignal },
  ) => Promise<RemoteDataResult<T>>;
};

export type AdvancedTableProps<T> = {
  data: T[];
  columns: Column<T>[];
  theme?: "light" | "dark";
  audit?: AuditConfig;
  onAuditLog?: (log: AuditLog) => void;
  onAuditLogsChange?: (logs: AuditLog[]) => void;
  editable?: boolean;
  showRecentEdits?: boolean;
  rules?: Rule<T>[];
  workflow?: WorkflowConfig<T>;
  onStateChange?: (row: T, newState: string) => void;
  plugins?: GridPlugin<T>[];
  tree?: TreeConfig<T>;
  defaultPageSize?: number;
  sortable?: boolean;
  resizable?: boolean;
  rowReorderable?: boolean;
  showRowDragHandle?: boolean;
  getRowId?: (row: T, index: number) => string | number;
  maxBodyHeight?: number | string;
  pagination?: boolean;
  search?: SearchConfig<T>;
  searchRightSideElement?: ReactElement;
  loading?: boolean;
  remoteDataSource?: RemoteDataSource<T>;
  handleRowClicked?: (row: T, index: number, router: unknown) => void;
  storageKey?: string; // Optional custom storage key for rows per page
  /** Show or hide the built-in light/dark mode toggle. Defaults to true.
   *  Set to false when you control the theme externally via a wrapper:
   *  <div className="rg-theme-dark"><RGGrid ... showThemeSwitch={false} /></div> */
  showThemeSwitch?: boolean;
};

const DEFAULT_STORAGE_KEY = "table_rows_per_page";

// Helper: Get nested value safely
const getValue = (obj: unknown, key: string): unknown => {
  if (!obj || !key) return undefined;
  return key.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in acc) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
};

const setValue = (obj: unknown, key: string, value: unknown): unknown => {
  if (!obj || !key || typeof obj !== "object") return obj;
  const parts = key.split(".");
  const root = Array.isArray(obj)
    ? [...obj]
    : { ...(obj as Record<string, unknown>) };
  let cursor = root as Record<string, unknown>;
  let source: Record<string, unknown> | undefined =
    obj as Record<string, unknown>;

  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    const sourceValue: unknown = source?.[part];
    const nextBranch =
      sourceValue && typeof sourceValue === "object"
        ? Array.isArray(sourceValue)
          ? [...sourceValue]
          : { ...sourceValue }
        : {};
    cursor[part] = nextBranch;
    cursor = nextBranch as Record<string, unknown>;
    source =
      sourceValue && typeof sourceValue === "object"
        ? (sourceValue as Record<string, unknown>)
        : undefined;
  }

  cursor[parts[parts.length - 1]] = value;
  return root;
};

const coerceValue = (raw: string, previous: unknown): unknown => {
  if (typeof previous === "number") {
    const parsed = Number(raw);
    return Number.isNaN(parsed) ? raw : parsed;
  }
  if (typeof previous === "boolean") {
    const normalized = raw.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
  }
  return raw;
};

type WorkflowTone = "success" | "warning" | "danger" | "info" | "neutral";
type RuleTooltipTone = "error" | "warn" | "info";
type RuleTooltipState = {
  message: string;
  action: RuleTooltipTone;
  top: number;
  left: number;
};

const formatWorkflowState = (value: string) => {
  if (!value) return "Unassigned";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const resolveWorkflowTone = (value: string): WorkflowTone => {
  if (!value) return "neutral";
  const normalized = value.toLowerCase();
  if (
    normalized.includes("approve") ||
    normalized.includes("active") ||
    normalized.includes("success") ||
    normalized.includes("complete")
  ) {
    return "success";
  }
  if (
    normalized.includes("reject") ||
    normalized.includes("denied") ||
    normalized.includes("error") ||
    normalized.includes("fail")
  ) {
    return "danger";
  }
  if (
    normalized.includes("review") ||
    normalized.includes("pending") ||
    normalized.includes("risk") ||
    normalized.includes("hold")
  ) {
    return "warning";
  }
  if (
    normalized.includes("draft") ||
    normalized.includes("info") ||
    normalized.includes("queued")
  ) {
    return "info";
  }
  return "neutral";
};

const resolveRuleTooltipTone = (value: string | undefined): RuleTooltipTone => {
  if (value === "error" || value === "warn" || value === "info") {
    return value;
  }
  return "info";
};

// Helper: Get rows per page from localStorage (SSR-safe)
const getStoredRowsPerPage = (
  storageKey: string,
  defaultValue: number,
): number | "all" => {
  if (typeof window === "undefined") return defaultValue;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === "all") return "all";
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // localStorage may be blocked (private mode, etc.) — fall back silently
  }
  return defaultValue;
};

// Helper: Get URL params
const getUrlParams = () => {
  if (typeof window === "undefined") return { page: null, pageSize: null };
  const params = new URLSearchParams(window.location.search);
  const page = params.get("page");
  const pageSize = params.get("pageSize");
  return {
    page: page ? parseInt(page, 10) : null,
    pageSize: pageSize ? parseInt(pageSize, 10) : null,
  };
};

const DEFAULT_AI_MODELS: AISearchModelOption[] = [
  { id: "openai/gpt-5-mini", label: "OpenAI · GPT-5 mini" },
  { id: "openai/gpt-4.1", label: "OpenAI · GPT-4.1" },
  {
    id: "groq/llama-3.3-70b-versatile",
    label: "Groq · Llama 3.3 70B Versatile",
  },
  { id: "gemini/gemini-1.5-flash", label: "Gemini · 1.5 Flash" },
  {
    id: "huggingface/meta-llama/Meta-Llama-3-8B-Instruct",
    label: "Hugging Face · Llama 3 8B Instruct",
  },
];
const DEFAULT_AI_PLACEHOLDER_PROMPTS = [
  "Explain this dataset in plain language",
  "Group by country -> plan and show revenue metrics",
  "Find churn risks and summarize why",
  "Show top 5 accounts by MRR with insights",
];
const GROUP_BY_PARSE_NOISE_TOKENS = new Set([
  "data",
  "dataset",
  "row",
  "rows",
  "record",
  "records",
  "metric",
  "metrics",
  "insight",
  "insights",
  "result",
  "results",
]);
const GROUP_BY_TRAILING_CLAUSE_REGEX =
  /\b(?:with|show|display|including|where|having|sorted|order(?:ed)?\s+by|top|bottom|limit|metrics?|insights?)\b.*$/i;

const AI_TREE_ROW_ID_KEY = "__rgAiTreeRowId";
const AI_TREE_PARENT_ID_KEY = "__rgAiTreeParentId";
const AI_TREE_ROW_KIND_KEY = "__rgAiTreeRowKind";

const isRecordValue = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const toDateValue = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }
  if (typeof value === "string" || typeof value === "number") {
    const next = new Date(value);
    return Number.isFinite(next.getTime()) ? next : null;
  }
  return null;
};

const formatDateBucketValue = (
  value: unknown,
  unit: AIQueryPlanDateBucketUnit,
): string | null => {
  const date = toDateValue(value);
  if (!date) return null;

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  if (unit === "day") {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  if (unit === "month") {
    return `${year}-${String(month).padStart(2, "0")}`;
  }
  if (unit === "quarter") {
    const quarter = Math.floor((month - 1) / 3) + 1;
    return `${year}-Q${quarter}`;
  }
  if (unit === "year") {
    return String(year);
  }

  const reference = new Date(Date.UTC(year, date.getUTCMonth(), day));
  reference.setUTCDate(reference.getUTCDate() + 4 - (reference.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(reference.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((reference.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${reference.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};

const toNumericValue = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.replace(/[,$%\s]/g, "");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const isLikelyIdentifierColumn = (
  columnKey: string,
  columnLabel?: string,
): boolean => {
  const normalizedKey = columnKey.trim().toLowerCase();
  if (
    normalizedKey === "id" ||
    normalizedKey.endsWith(".id") ||
    normalizedKey.endsWith("_id") ||
    normalizedKey === "key" ||
    normalizedKey.endsWith(".key") ||
    normalizedKey.endsWith("_key")
  ) {
    return true;
  }

  const normalizedLabel = (columnLabel ?? "").trim().toLowerCase();
  return (
    normalizedLabel === "id" ||
    normalizedLabel === "identifier" ||
    normalizedLabel.endsWith(" id")
  );
};

const normalizeSemanticToken = (value: string): string => {
  return value
    .toLowerCase()
    .replace(/[_./-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const parseGroupByCandidates = (query: string): string[] => {
  const match = query.match(/group(?:ed)?\s+by\s+(.+)/i);
  if (!match?.[1]) return [];

  const raw = match[1]
    .replace(/\bthen\b/gi, ",")
    .replace(/->/g, ",")
    .replace(/>/g, ",")
    .replace(/\band\b/gi, ",");

  return raw
    .split(",")
    .map((token) =>
      token
        .replace(/^group(?:ed)?\s+by\s+/i, "")
        .replace(GROUP_BY_TRAILING_CLAUSE_REGEX, "")
        .replace(/^[\s:]+/, "")
        .replace(/[^\w.\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase(),
    )
    .filter(
      (token) =>
        token.length > 0 &&
        !GROUP_BY_PARSE_NOISE_TOKENS.has(token),
    );
};

const resolveAiGroupByColumns = <T,>(
  query: string,
  columns: Column<T>[],
  explicitGroupByLevels?: string[],
  explicitGroupBy?: string,
): string[] => {
  const orderedKeys = columns.map((column) => String(column.key));
  const normalizedKeys = orderedKeys.map((key) => key.toLowerCase());
  const semanticKeys = orderedKeys.map((key) => normalizeSemanticToken(key));
  const semanticLabels = columns.map((column) =>
    normalizeSemanticToken(column.label),
  );

  const tryResolve = (candidate: string | undefined): string | null => {
    if (!candidate || candidate.trim().length === 0) return null;
    const normalized = candidate.trim().toLowerCase();
    const semanticCandidate = normalizeSemanticToken(candidate);

    const exactIndex = normalizedKeys.findIndex((key) => key === normalized);
    if (exactIndex !== -1) return orderedKeys[exactIndex];

    const exactSemanticKeyIndex = semanticKeys.findIndex(
      (key) => key === semanticCandidate,
    );
    if (exactSemanticKeyIndex !== -1) return orderedKeys[exactSemanticKeyIndex];

    const exactSemanticLabelIndex = semanticLabels.findIndex(
      (label) => label === semanticCandidate,
    );
    if (exactSemanticLabelIndex !== -1) {
      return orderedKeys[exactSemanticLabelIndex];
    }

    const fuzzyIndex = normalizedKeys.findIndex(
      (key) => key.includes(normalized) || normalized.includes(key),
    );
    if (fuzzyIndex !== -1) return orderedKeys[fuzzyIndex];

    const fuzzySemanticKeyIndex = semanticKeys.findIndex(
      (key) => key.includes(semanticCandidate) || semanticCandidate.includes(key),
    );
    if (fuzzySemanticKeyIndex !== -1) return orderedKeys[fuzzySemanticKeyIndex];

    const fuzzySemanticLabelIndex = semanticLabels.findIndex(
      (label) =>
        label.includes(semanticCandidate) || semanticCandidate.includes(label),
    );
    if (fuzzySemanticLabelIndex !== -1) {
      return orderedKeys[fuzzySemanticLabelIndex];
    }

    if (normalized === "country") {
      const regionIndex = normalizedKeys.findIndex((key) =>
        key.includes("region"),
      );
      if (regionIndex !== -1) return orderedKeys[regionIndex];
    }

    return null;
  };

  const candidates = [
    ...(Array.isArray(explicitGroupByLevels) ? explicitGroupByLevels : []),
    ...(explicitGroupBy ? [explicitGroupBy] : []),
    ...parseGroupByCandidates(query),
  ];

  const resolved: string[] = [];
  const seen = new Set<string>();
  candidates.forEach((candidate) => {
    const columnKey = tryResolve(candidate);
    if (!columnKey) return;
    if (seen.has(columnKey)) return;
    seen.add(columnKey);
    resolved.push(columnKey);
  });

  return resolved;
};

const isAiGroupRow = (row: unknown): boolean => {
  if (!isRecordValue(row)) return false;
  return row[AI_TREE_ROW_KIND_KEY] === "group";
};

const formatAIMetricValue = (metric: AISearchGroupedMetric): string => {
  if (metric.value === null || metric.value === undefined) return "-";
  if (typeof metric.value !== "number") return String(metric.value);

  if (metric.format === "currency") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(metric.value);
  }

  if (metric.format === "percent") {
    return `${(metric.value * 100).toFixed(2)}%`;
  }

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(metric.value);
};

const formatAIQueryPlanSummary = (plan: AIQueryPlan): string => {
  const steps: string[] = [];

  if (Array.isArray(plan.filters) && plan.filters.length > 0) {
    steps.push(`Filter(${plan.filters.length})`);
  }
  if (Array.isArray(plan.groupBy) && plan.groupBy.length > 0) {
    steps.push(`Group(${plan.groupBy.join(" -> ")})`);
  }
  if (plan.presentation) {
    steps.push(`View(${plan.presentation})`);
  }
  if (Array.isArray(plan.metrics) && plan.metrics.length > 0) {
    steps.push(`Metrics(${plan.metrics.length})`);
  }
  if (Array.isArray(plan.dateBuckets) && plan.dateBuckets.length > 0) {
    steps.push(`DateBuckets(${plan.dateBuckets.length})`);
  }
  if (typeof plan.topNPerGroup === "number" && plan.topNPerGroup > 0) {
    steps.push(`TopN/Group(${plan.topNPerGroup})`);
  }
  if (plan.includeGrandTotal) {
    steps.push("GrandTotal");
  }
  if (plan.sort?.column) {
    steps.push(`Sort(${plan.sort.column} ${plan.sort.direction ?? "desc"})`);
  }
  if (typeof plan.limit === "number" && plan.limit > 0) {
    steps.push(`Limit(${plan.limit})`);
  }

  return steps.length > 0 ? steps.join(" > ") : "No operations";
};

const toErrorMessage = (error: unknown): string => {
  if (typeof error === "string" && error.trim().length > 0) {
    return error;
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) {
      return message;
    }
  }
  return "Unable to load rows from remote data source.";
};

function AdvancedTableInner<T extends Record<string, unknown>>(
  props: AdvancedTableProps<T>,
  ref: React.Ref<RGGridHandle>,
) {
  const {
    data = [],
    columns = [],
    theme: themeProp,
    audit,
    onAuditLog,
    onAuditLogsChange,
    editable = false,
    showRecentEdits = false,
    rules,
    workflow,
    onStateChange,
    plugins,
    tree,
    defaultPageSize = 10,
    sortable = true,
    resizable = true,
    rowReorderable = true,
    showRowDragHandle = true,
    getRowId,
    maxBodyHeight,
    pagination = true,
    search,
    searchRightSideElement,
    loading = false,
    remoteDataSource,
    handleRowClicked,
    storageKey = DEFAULT_STORAGE_KEY,
    showThemeSwitch = true,
  } = props;

  // Theme — SSR-safe: start with light, hydrate after first client paint.
  //
  // When showThemeSwitch={true}  → per-instance local state; applies rg-theme-{theme}
  //                                 directly on this wrapper.
  // When showThemeSwitch={false} → does NOT read localStorage and does NOT apply
  //                                 rg-theme-* to this wrapper. For detached portals we
  //                                 detect html.dark instead.
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const containerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const [scrollContainer, setScrollContainer] =
    useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (themeProp) {
      setTheme(themeProp);
      return;
    }

    if (!showThemeSwitch) {
      // External theme control: detect from the html element so the portal matches.
      // Do NOT read localStorage — the wrapper class is the source of truth.
      try {
        const isDark = document.documentElement.classList.contains("dark");
        setTheme(isDark ? "dark" : "light");
      } catch {
        // ignore
      }
      return;
    }

    try {
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      const initial: "light" | "dark" = systemDark ? "dark" : "light";
      setTheme(initial);
    } catch {
      // matchMedia may not be available — fall back to light
    }
  }, [showThemeSwitch, themeProp]);

  // Framework-agnostic readiness flag — resolves after first client paint
  const [isRouterReady, setIsRouterReady] = useState(false);
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeData = Array.isArray(data) ? data : [];
  const isRemoteDataMode = typeof remoteDataSource?.fetchRows === "function";
  const [tableData, setTableData] = useState<T[]>(safeData);
  const tableDataRef = useRef<T[]>(safeData);
  const [remoteTotalRows, setRemoteTotalRows] = useState<number | null>(null);
  const [remoteMetadata, setRemoteMetadata] = useState<Record<string, unknown> | null>(
    null,
  );
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const remoteRequestSequenceRef = useRef(0);
  const effectiveLoading = loading || remoteLoading;
  const resolvedMaxBodyHeight =
    typeof maxBodyHeight === "number"
      ? `${maxBodyHeight}px`
      : maxBodyHeight || "min(720px, calc(100svh - 220px))";
  const searchConfig = search ?? {};
  const searchEnabled = searchConfig.enabled ?? true;
  const showBuiltInSearchToolbar = searchEnabled && (searchConfig.showToolbar ?? true);
  const aiConfig = searchConfig.ai;
  const aiEnabled = searchEnabled && Boolean(aiConfig?.enabled);
  const allowSearchModeToggle = aiEnabled && (searchConfig.allowModeToggle ?? true);
  const defaultSearchMode: SearchMode =
    aiEnabled && searchConfig.defaultMode === "ai" ? "ai" : "standard";

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "",
    direction: "asc",
  });
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [originalColumnWidths, setOriginalColumnWidths] = useState<
    Record<string, number>
  >({});
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState<number | "all">(
    defaultPageSize,
  );
  const remoteRowsPerPageOptions = useMemo<(number | "all")[]>(
    () => (isRemoteDataMode ? [10, 25, 50, 100, 200] : [10, 50, 100, 200, 500, "all"]),
    [isRemoteDataMode],
  );
  const [searchMode, setSearchMode] = useState<SearchMode>(defaultSearchMode);
  const [standardSearchTerm, setStandardSearchTerm] = useState("");
  const standardQueryFromProps = searchConfig.standard?.query;
  const isStandardSearchControlled = typeof standardQueryFromProps === "string";
  const effectiveStandardSearchTerm = isStandardSearchControlled
    ? standardQueryFromProps
    : standardSearchTerm;
  const [aiQuery, setAiQuery] = useState("");
  const aiModels = useMemo<AISearchModelOption[]>(() => {
    const configuredModels = aiConfig?.models?.filter(
      (model): model is AISearchModelOption =>
        typeof model?.id === "string" &&
        model.id.trim().length > 0 &&
        typeof model?.label === "string" &&
        model.label.trim().length > 0,
    );

    return configuredModels && configuredModels.length > 0
      ? configuredModels
      : DEFAULT_AI_MODELS;
  }, [aiConfig?.models]);
  const resolvedDefaultAiModel = useMemo(() => {
    if (
      aiConfig?.defaultModel &&
      aiModels.some((model) => model.id === aiConfig.defaultModel)
    ) {
      return aiConfig.defaultModel;
    }
    return aiModels[0]?.id ?? "openai/gpt-5-mini";
  }, [aiConfig?.defaultModel, aiModels]);
  const [selectedAiModel, setSelectedAiModel] =
    useState<string>(resolvedDefaultAiModel);
  const aiPlaceholderPrompts = useMemo(() => {
    const configuredPrompts = aiConfig?.placeholderPrompts?.filter(
      (prompt): prompt is string =>
        typeof prompt === "string" && prompt.trim().length > 0,
    );
    if (configuredPrompts && configuredPrompts.length > 0) {
      return configuredPrompts;
    }
    return DEFAULT_AI_PLACEHOLDER_PROMPTS;
  }, [aiConfig?.placeholderPrompts]);
  const [aiPlaceholderPromptIndex, setAiPlaceholderPromptIndex] = useState(0);
  const isInitialMount = useRef(true);
  const isUserAction = useRef(false); // Track user-initiated changes
  const draggedColumn = useRef<string | null>(null);
  const dragOverColumn = useRef<string | null>(null);
  const isDragging = useRef(false);
  const draggedRowId = useRef<string | null>(null);
  const isRowDragging = useRef(false);
  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);
  const rowIdMapRef = useRef(new WeakMap<object, string>());
  const rowIdCounter = useRef(0);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const flipPositionsRef = useRef<Map<string, number> | null>(null);
  const lastReorderTargetRef = useRef<string | null>(null);
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    column: string;
  } | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  const [activeFilters, setActiveFilters] = useState<ColumnFilters>({});
  const [openFilterCol, setOpenFilterCol] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popoverPosition, setPopoverPosition] = useState<{
    top: number;
    left: number;
  }>({
    top: 0,
    left: 0,
  });
  const [workflowPopover, setWorkflowPopover] = useState<{
    rowId: string;
    columnKey: string;
    currentState: string;
    options: string[];
    top: number;
    left: number;
  } | null>(null);
  const [ruleTooltip, setRuleTooltip] = useState<RuleTooltipState | null>(null);

  const storedRowsPerPageRef = useRef<number | "all">(defaultPageSize);

  useEffect(() => {
    if (isRemoteDataMode) return;
    setTableData(safeData);
  }, [isRemoteDataMode, safeData]);
  useEffect(() => {
    if (!isRemoteDataMode) return;
    if (rowsPerPage !== "all") return;
    const fallbackPageSize =
      typeof defaultPageSize === "number" &&
      Number.isFinite(defaultPageSize) &&
      defaultPageSize > 0
        ? Math.min(Math.max(Math.floor(defaultPageSize), 1), 200)
        : 25;
    isUserAction.current = false;
    setRowsPerPage(fallbackPageSize);
    setCurrentPage(1);
  }, [defaultPageSize, isRemoteDataMode, rowsPerPage]);

  useEffect(() => {
    setScrollContainer(tableRef.current);
  }, []);

  useEffect(() => {
    if (!aiEnabled && searchMode !== "standard") {
      setSearchMode("standard");
    }
  }, [aiEnabled, searchMode]);

  useEffect(() => {
    if (aiEnabled && !allowSearchModeToggle && searchMode !== defaultSearchMode) {
      setSearchMode(defaultSearchMode);
    }
  }, [aiEnabled, allowSearchModeToggle, defaultSearchMode, searchMode]);

  useEffect(() => {
    if (aiModels.some((model) => model.id === selectedAiModel)) return;
    setSelectedAiModel(resolvedDefaultAiModel);
  }, [aiModels, resolvedDefaultAiModel, selectedAiModel]);
  useEffect(() => {
    setAiPlaceholderPromptIndex(0);
  }, [aiPlaceholderPrompts]);
  useEffect(() => {
    if (!showBuiltInSearchToolbar) return;
    if (!aiEnabled || searchMode !== "ai") return;
    if (aiQuery.trim().length > 0) return;
    if (aiPlaceholderPrompts.length <= 1) return;

    const intervalMs =
      typeof aiConfig?.placeholderIntervalMs === "number" &&
      aiConfig.placeholderIntervalMs >= 1200
        ? aiConfig.placeholderIntervalMs
        : 2800;

    const timer = window.setInterval(() => {
      setAiPlaceholderPromptIndex((previous) =>
        previous + 1 >= aiPlaceholderPrompts.length ? 0 : previous + 1,
      );
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    aiConfig?.placeholderIntervalMs,
    aiEnabled,
    aiPlaceholderPrompts,
    aiQuery,
    searchMode,
    showBuiltInSearchToolbar,
  ]);

  const effectiveShowThemeSwitch = showThemeSwitch && !themeProp;

  useEffect(() => {
    tableDataRef.current = tableData;
  }, [tableData]);

  useEffect(() => {
    if (!editingCell) return;
    const focusInput = () => {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    };
    requestAnimationFrame(focusInput);
  }, [editingCell]);

  const captureRowPositions = () => {
    const positions = new Map<string, number>();
    rowRefs.current.forEach((rowEl, id) => {
      positions.set(id, rowEl.getBoundingClientRect().top);
    });
    return positions;
  };

  useEffect(() => {
    if (!flipPositionsRef.current) return;

    const previousPositions = flipPositionsRef.current;
    flipPositionsRef.current = null;

    const animatedRows: Array<() => void> = [];

    rowRefs.current.forEach((rowEl, id) => {
      const prevTop = previousPositions.get(id);
      if (prevTop === undefined) return;

      const nextTop = rowEl.getBoundingClientRect().top;
      const delta = prevTop - nextTop;

      if (delta === 0) return;

      rowEl.style.transition = "transform 0s";
      rowEl.style.transform = `translateY(${delta}px)`;

      animatedRows.push(() => {
        rowEl.style.transition = "transform 180ms ease";
        rowEl.style.transform = "";
      });
    });

    if (animatedRows.length === 0) return;

    requestAnimationFrame(() => {
      animatedRows.forEach((animate) => animate());
    });
  }, [tableData]);

  const resolveRowId = useCallback(
    (row: T, index: number) => {
      if (row && typeof row === "object") {
        const aiRowId = (row as Record<string, unknown>)[AI_TREE_ROW_ID_KEY];
        if (typeof aiRowId === "string" || typeof aiRowId === "number") {
          return String(aiRowId);
        }
      }

      const resolved = getRowId?.(row, index);
      if (resolved !== undefined && resolved !== null) {
        return String(resolved);
      }

      if (row && typeof row === "object") {
        const candidate =
          (row as Record<string, unknown>).id ??
          (row as Record<string, unknown>).key;
        if (candidate !== undefined && candidate !== null) {
          return String(candidate);
        }

        const existing = rowIdMapRef.current.get(row as object);
        if (existing) return existing;
        const generated = `row-${rowIdCounter.current++}`;
        rowIdMapRef.current.set(row as object, generated);
        return generated;
      }

      if (row !== undefined && row !== null) {
        return String(row);
      }

      return String(index);
    },
    [getRowId],
  );

  // Sync initial state from URL/localStorage after mount to avoid SSR mismatch
  useEffect(() => {
    const stored = getStoredRowsPerPage(storageKey, defaultPageSize);
    storedRowsPerPageRef.current = stored;

    const urlParams = getUrlParams();
    const initialPage =
      urlParams.page && urlParams.page > 0 ? urlParams.page : 1;
    const initialPageSize =
      urlParams.pageSize && urlParams.pageSize > 0
        ? urlParams.pageSize
        : stored;

    setCurrentPage(initialPage);
    setRowsPerPage(initialPageSize);
    setIsRouterReady(true);
  }, [storageKey, defaultPageSize]);

  // Sync state with URL on browser back/forward navigation
  useEffect(() => {
    if (!isRouterReady) return;

    const handlePopState = () => {
      const urlParams = getUrlParams();
      const newPage = urlParams.page && urlParams.page > 0 ? urlParams.page : 1;
      const newPageSize =
        urlParams.pageSize && urlParams.pageSize > 0
          ? urlParams.pageSize
          : storedRowsPerPageRef.current;

      if (newPage !== currentPage) setCurrentPage(newPage);
      if (newPageSize !== rowsPerPage) setRowsPerPage(newPageSize);
    };

    // Initial sync from URL params (only on mount)
    if (isInitialMount.current) {
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
      );
      const urlPage = params.get("page")
        ? parseInt(params.get("page")!, 10)
        : null;
      const urlPageSize = params.get("pageSize")
        ? parseInt(params.get("pageSize")!, 10)
        : null;

      if (urlPage && urlPage > 0 && urlPage !== currentPage) {
        setCurrentPage(urlPage);
      }
      if (urlPageSize && urlPageSize > 0 && urlPageSize !== rowsPerPage) {
        setRowsPerPage(urlPageSize);
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isRouterReady]);

  // Update URL when page or pageSize changes (only for user actions)
  useEffect(() => {
    if (
      !isRouterReady ||
      isInitialMount.current ||
      effectiveLoading ||
      !isUserAction.current
    ) {
      isInitialMount.current = false;
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const targetPage = String(currentPage);
    const targetPageSize = rowsPerPage !== "all" ? String(rowsPerPage) : null;

    // Check if URL update is needed
    const pageMatches = params.get("page") === targetPage;
    const pageSizeMatches =
      rowsPerPage === "all"
        ? !params.get("pageSize")
        : params.get("pageSize") === targetPageSize;

    if (pageMatches && pageSizeMatches) {
      isUserAction.current = false;
      return;
    }

    if (rowsPerPage !== "all") {
      params.set("page", targetPage);
      params.set("pageSize", targetPageSize!);
    } else {
      params.delete("page");
      params.delete("pageSize");
    }

    const newUrl =
      window.location.pathname +
      (params.toString() ? `?${params.toString()}` : "") +
      window.location.hash;

    window.history.replaceState(window.history.state, "", newUrl);

    isUserAction.current = false;
  }, [currentPage, rowsPerPage, isRouterReady, effectiveLoading]);

  // Handle row click
  const handleRowClick = (row: T, index: number) => {
    if (isRowDragging.current) return;
    if (handleRowClicked) {
      handleRowClicked(row, index, null);
    }
  };

  // Initialize column widths and order
  useEffect(() => {
    if (safeColumns.length === 0 || !containerRef.current) return;
    const containerWidth = containerRef.current.offsetWidth;

    const fixedWidthTotal = safeColumns.reduce(
      (sum, col) => sum + (col.width || 0),
      0,
    );
    const flexibleColumns = safeColumns.filter((col) => !col.width);
    const flexibleWidth =
      flexibleColumns.length > 0
        ? (containerWidth - fixedWidthTotal) / flexibleColumns.length
        : 0;

    const initialWidths: Record<string, number> = {};
    safeColumns.forEach((col) => {
      const min = col.minWidth || 80;
      initialWidths[String(col.key)] = Math.max(
        col.width || flexibleWidth || 150,
        min,
      );
    });
    setColumnWidths(initialWidths);
    setOriginalColumnWidths(initialWidths);

    // Initialize column order
    setColumnOrder(safeColumns.map((col) => String(col.key)));
  }, [safeColumns]);

  // Get ordered columns
  const orderedColumns =
    columnOrder.length > 0
      ? (columnOrder
          .map((key) => safeColumns.find((col) => String(col.key) === key))
          .filter(Boolean) as Column<T>[])
      : safeColumns;
  const standardGlobalFilterMatcher = useMemo<
    GlobalFilterMatcher<T> | undefined
  >(() => {
    const matcher = searchConfig.standard?.matcher;
    if (!matcher) return undefined;
    return (row, query) => matcher(row, query, { columns: orderedColumns, getValue });
  }, [getValue, orderedColumns, searchConfig.standard?.matcher]);
  const activeGlobalFilter =
    searchEnabled && searchMode === "standard" ? effectiveStandardSearchTerm : "";
  const resolvedAiRequestMode: "full-data" | "plan-only" =
    aiConfig?.requestMode ?? (isRemoteDataMode ? "plan-only" : "full-data");
  const aiMaxContextRows =
    typeof aiConfig?.maxContextRows === "number" &&
    Number.isFinite(aiConfig.maxContextRows) &&
    aiConfig.maxContextRows > 0
      ? Math.min(Math.floor(aiConfig.maxContextRows), 500)
      : 80;
  const aiContextRows =
    resolvedAiRequestMode === "plan-only"
      ? tableData.slice(0, aiMaxContextRows)
      : tableData;
  const aiRequestMetadata = useMemo<Record<string, unknown>>(
    () => ({
      requestMode: resolvedAiRequestMode,
      totalRowsAvailable:
        isRemoteDataMode && typeof remoteTotalRows === "number"
          ? remoteTotalRows
          : tableData.length,
      contextRows: aiContextRows.length,
      remoteDataMode: isRemoteDataMode,
      page: currentPage,
      pageSize: rowsPerPage,
      sort: sortConfig.key
        ? {
            key: sortConfig.key,
            direction: sortConfig.direction,
          }
        : undefined,
      filters: activeFilters,
      globalFilter: activeGlobalFilter || undefined,
    }),
    [
      activeFilters,
      activeGlobalFilter,
      aiContextRows.length,
      currentPage,
      isRemoteDataMode,
      remoteTotalRows,
      resolvedAiRequestMode,
      rowsPerPage,
      sortConfig.direction,
      sortConfig.key,
      tableData.length,
    ],
  );
  const aiSearchController = useAISearchController<T>({
    enabled: aiEnabled,
    query: aiQuery,
    model: selectedAiModel,
    rows: aiContextRows,
    columns: orderedColumns,
    requestMetadata: aiRequestMetadata,
    executor: aiConfig?.executor,
    enablePlanExecution: aiConfig?.enablePlanExecution,
    planValidator: aiConfig?.planValidator,
    planExecutor: aiConfig?.planExecutor,
    onPlanValidationError: aiConfig?.onPlanValidationError,
    getRowId: resolveRowId,
    getValue,
    emptyQueryMessage: aiConfig?.emptyQueryMessage,
    onResult: aiConfig?.onResult,
    onError: aiConfig?.onError,
  });
  const aiSearchState = aiSearchController.state;
  const aiApplyRowFilter = aiConfig?.applyRowFilter ?? true;
  const remoteAuthoritativeAiResult = useMemo<AISearchResult | null>(() => {
    if (!isRemoteDataMode || searchMode !== "ai") return null;
    const candidate = remoteMetadata?.aiResult;
    if (!isRecordValue(candidate)) return null;
    return candidate as AISearchResult;
  }, [isRemoteDataMode, remoteMetadata, searchMode]);
  const aiEffectiveResult = useMemo<AISearchResult | null>(() => {
    const localResult = aiSearchState.result;
    if (!remoteAuthoritativeAiResult) return localResult;
    if (!localResult) return remoteAuthoritativeAiResult;

    return {
      ...localResult,
      ...remoteAuthoritativeAiResult,
      metadata: {
        ...(localResult.metadata ?? {}),
        ...(remoteAuthoritativeAiResult.metadata ?? {}),
      },
    };
  }, [aiSearchState.result, remoteAuthoritativeAiResult]);
  const availableRowIdMap = useMemo(() => {
    const next = new Map<T, string>();
    tableData.forEach((row, index) => {
      next.set(row, String(resolveRowId(row, index)));
    });
    return next;
  }, [resolveRowId, tableData]);
  const availableRowIdSet = useMemo(() => {
    return new Set(Array.from(availableRowIdMap.values()));
  }, [availableRowIdMap]);
  const aiResolvedMatchedRowIds = useMemo<string[] | undefined>(() => {
    const matched = aiEffectiveResult?.matchedRowIds;
    if (!Array.isArray(matched) || matched.length === 0) return undefined;

    const validIds = matched
      .map((id) => String(id))
      .filter((id) => availableRowIdSet.has(id));

    return validIds.length > 0 ? validIds : undefined;
  }, [aiEffectiveResult?.matchedRowIds, availableRowIdSet]);
  const aiResolvedResult = useMemo(() => {
    const result = aiEffectiveResult;
    if (!result) return null;

    if (!Array.isArray(result.matchedRowIds) || result.matchedRowIds.length === 0) {
      return result;
    }

    if (!aiResolvedMatchedRowIds) {
      return {
        ...result,
        matchedRowIds: undefined,
      };
    }

    return {
      ...result,
      matchedRowIds: aiResolvedMatchedRowIds,
    };
  }, [aiResolvedMatchedRowIds, aiEffectiveResult]);
  const aiRequestPlan = useMemo(() => {
    if (searchMode !== "ai") return undefined;
    return aiSearchState.result?.plan;
  }, [aiSearchState.result?.plan, searchMode]);
  const remoteRequest = useMemo<RemoteDataRequest | null>(() => {
    if (!isRemoteDataMode) return null;
    return {
      page: currentPage,
      pageSize: rowsPerPage,
      sort: sortConfig.key
        ? {
            key: sortConfig.key,
            direction: sortConfig.direction,
          }
        : undefined,
      filters: activeFilters,
      globalFilter: activeGlobalFilter || undefined,
      searchMode,
      aiPlan: aiRequestPlan,
    };
  }, [
    activeFilters,
    activeGlobalFilter,
    aiRequestPlan,
    currentPage,
    isRemoteDataMode,
    rowsPerPage,
    searchMode,
    sortConfig.direction,
    sortConfig.key,
  ]);
  const remoteRequestSignature = useMemo(() => {
    if (!remoteRequest) return "";
    return JSON.stringify(remoteRequest);
  }, [remoteRequest]);
  useEffect(() => {
    if (!isRemoteDataMode || !remoteDataSource || !remoteRequestSignature) return;

    let requestPayload: RemoteDataRequest;
    try {
      requestPayload = JSON.parse(remoteRequestSignature) as RemoteDataRequest;
    } catch {
      setRemoteError("Failed to prepare remote request.");
      return;
    }

    const requestSequence = remoteRequestSequenceRef.current + 1;
    remoteRequestSequenceRef.current = requestSequence;
    const controller = new AbortController();

    setRemoteLoading(true);
    setRemoteError(null);
    setRemoteMetadata(null);

    remoteDataSource
      .fetchRows(requestPayload, { signal: controller.signal })
      .then((payload) => {
        if (remoteRequestSequenceRef.current !== requestSequence) return;
        const nextRows = Array.isArray(payload?.rows) ? payload.rows : [];
        const nextTotalRows =
          typeof payload?.totalRows === "number" && Number.isFinite(payload.totalRows)
            ? Math.max(0, Math.floor(payload.totalRows))
            : nextRows.length;
        setTableData(nextRows);
        setRemoteTotalRows(nextTotalRows);
        setRemoteMetadata(
          payload?.metadata && isRecordValue(payload.metadata)
            ? (payload.metadata as Record<string, unknown>)
            : null,
        );
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (remoteRequestSequenceRef.current !== requestSequence) return;
        setTableData([]);
        setRemoteTotalRows(0);
        setRemoteError(toErrorMessage(error));
        setRemoteMetadata(null);
      })
      .finally(() => {
        if (remoteRequestSequenceRef.current !== requestSequence) return;
        setRemoteLoading(false);
      });

    return () => controller.abort();
  }, [
    isRemoteDataMode,
    remoteDataSource,
    remoteRequestSignature,
  ]);
  const aiGroupingColumnKeys = useMemo(() => {
    if (!aiEnabled || searchMode !== "ai") return null;
    if (aiSearchState.status !== "success") return null;

    const groupedSection = aiResolvedResult?.groupedMetrics?.[0];
    const uiHints = aiResolvedResult?.ui;
    const hasExplicitGroupIntent = /group(?:ed)?\s+by/i.test(aiSearchState.query);
    const isPivotPresentation =
      uiHints?.presentation === "pivot" ||
      /\bpivot\b|\bcross\s*tab\b|\bcrosstab\b/i.test(aiSearchState.query);
    const hasGroupingSignal =
      uiHints?.presentation === "tree-group" ||
      (hasExplicitGroupIntent && !isPivotPresentation);
    if (!hasGroupingSignal) return null;

    const resolvedColumns = resolveAiGroupByColumns(
      aiSearchState.query,
      orderedColumns,
      uiHints?.groupByLevels,
      uiHints?.groupBy ?? groupedSection?.groupBy,
    );
    return resolvedColumns.length > 0 ? resolvedColumns : null;
  }, [
    aiEnabled,
    aiSearchState.query,
    aiSearchState.status,
    aiResolvedResult,
    orderedColumns,
    searchMode,
  ]);
  const aiPrimaryGroupingColumnKey = aiGroupingColumnKeys?.[0] ?? null;
  const aiGroupingColumnLabels = useMemo(() => {
    if (!Array.isArray(aiGroupingColumnKeys) || aiGroupingColumnKeys.length === 0) {
      return null;
    }

    const queryMentionsCountry = /\bcountry\b/i.test(aiSearchState.query);
    return aiGroupingColumnKeys.map((columnKey) => {
      const matchingColumn = orderedColumns.find(
        (column) => String(column.key) === columnKey,
      );
      if (
        queryMentionsCountry &&
        columnKey.toLowerCase().includes("region")
      ) {
        return "Country";
      }
      return matchingColumn?.label ?? columnKey;
    });
  }, [aiGroupingColumnKeys, aiSearchState.query, orderedColumns]);
  const aiPrimaryGroupingLabel = aiGroupingColumnLabels?.[0] ?? null;
  const aiDateBucketByColumn = useMemo(() => {
    const map = new Map<string, AIQueryPlanDateBucketUnit>();
    (aiResolvedResult?.plan?.dateBuckets ?? []).forEach((bucket) => {
      map.set(bucket.column, bucket.unit);
    });
    return map;
  }, [aiResolvedResult?.plan?.dateBuckets]);
  const aiGroupedTreeData = useMemo<T[] | null>(() => {
    if (!Array.isArray(aiGroupingColumnKeys) || aiGroupingColumnKeys.length === 0) {
      return null;
    }
    if (orderedColumns.length === 0) return null;

    const matchedIdSet =
      aiApplyRowFilter &&
      Array.isArray(aiResolvedResult?.matchedRowIds) &&
      aiResolvedResult.matchedRowIds.length > 0
        ? new Set(aiResolvedResult.matchedRowIds.map((id) => String(id)))
        : null;

    const sourceRows =
      matchedIdSet === null
        ? tableData
        : tableData.filter((row, index) =>
            matchedIdSet.has(String(resolveRowId(row, index))),
          );

    if (sourceRows.length === 0) return [];

    const numericColumnKeys = orderedColumns
      .filter((column) => {
        const columnKey = String(column.key);
        if (aiGroupingColumnKeys.includes(columnKey)) return false;
        if (isLikelyIdentifierColumn(columnKey, column.label)) return false;
        return sourceRows.some(
          (row) => toNumericValue(getValue(row, columnKey)) !== null,
        );
      })
      .map((column) => String(column.key));

    const groupedRows: T[] = [];
    const firstColumnKey =
      aiPrimaryGroupingColumnKey ?? String(orderedColumns[0].key);

    const appendGroups = (
      rows: T[],
      level: number,
      parentGroupId: string | undefined,
      pathPrefix: string,
    ) => {
      const groupKey = aiGroupingColumnKeys[level];
      if (!groupKey) {
        rows.forEach((childRow) => {
          const childRecord = { ...(childRow as Record<string, unknown>) };
          const resolvedChildId =
            availableRowIdMap.get(childRow) ?? String(resolveRowId(childRow, 0));
          childRecord[AI_TREE_ROW_ID_KEY] = resolvedChildId;
          if (parentGroupId) {
            childRecord[AI_TREE_PARENT_ID_KEY] = parentGroupId;
          }
          childRecord[AI_TREE_ROW_KIND_KEY] = "data";
          groupedRows.push(childRecord as T);
        });
        return;
      }

      const buckets = new Map<string, T[]>();
      rows.forEach((row) => {
        const groupValueRaw = getValue(row, groupKey);
        const bucketUnit = aiDateBucketByColumn.get(groupKey);
        const bucketedValue =
          bucketUnit && groupValueRaw !== undefined && groupValueRaw !== null
            ? formatDateBucketValue(groupValueRaw, bucketUnit)
            : null;
        const groupValue =
          groupValueRaw === undefined ||
          groupValueRaw === null ||
          String(groupValueRaw).trim().length === 0
            ? "(empty)"
            : bucketedValue ?? String(groupValueRaw);
        const bucket = buckets.get(groupValue) ?? [];
        bucket.push(row);
        buckets.set(groupValue, bucket);
      });

      let groupIndex = 0;
      buckets.forEach((bucketRows, groupLabel) => {
        const groupId = `${pathPrefix}${groupKey}::${groupLabel}::${groupIndex}`;
        groupIndex += 1;

        const groupRow: Record<string, unknown> = {};
        orderedColumns.forEach((column) => {
          groupRow[String(column.key)] = undefined;
        });
        groupRow[groupKey] = groupLabel;
        if (groupRow[firstColumnKey] === undefined) {
          groupRow[firstColumnKey] = groupLabel;
        }
        groupRow[AI_TREE_ROW_ID_KEY] = groupId;
        groupRow[AI_TREE_ROW_KIND_KEY] = "group";
        if (parentGroupId) {
          groupRow[AI_TREE_PARENT_ID_KEY] = parentGroupId;
        }

        numericColumnKeys.forEach((columnKey) => {
          if (aiGroupingColumnKeys.includes(columnKey)) return;
          const sum = bucketRows.reduce((total, bucketRow) => {
            const numeric = toNumericValue(getValue(bucketRow, columnKey));
            return total + (numeric ?? 0);
          }, 0);
          groupRow[columnKey] = sum;
        });

        groupedRows.push(groupRow as T);

        appendGroups(bucketRows, level + 1, groupId, `${groupId}::`);
      });
    };

    appendGroups(sourceRows, 0, undefined, "__rg-ai-group__::");

    return groupedRows;
  }, [
    aiApplyRowFilter,
    aiGroupingColumnKeys,
    aiPrimaryGroupingColumnKey,
    aiDateBucketByColumn,
    availableRowIdMap,
    aiResolvedResult?.matchedRowIds,
    orderedColumns,
    resolveRowId,
    tableData,
  ]);
  const aiGroupingActive = Boolean(
    aiPrimaryGroupingColumnKey &&
      aiGroupedTreeData &&
      Array.isArray(aiGroupedTreeData) &&
      aiGroupedTreeData.length > 0,
  );
  const renderColumns = useMemo(() => {
    if (!aiGroupingActive || !aiPrimaryGroupingColumnKey) return orderedColumns;

    const groupColumnIndex = orderedColumns.findIndex(
      (column) => String(column.key) === aiPrimaryGroupingColumnKey,
    );
    if (groupColumnIndex < 0) return orderedColumns;

    const groupColumn = orderedColumns[groupColumnIndex];
    const normalizedGroupColumn =
      aiPrimaryGroupingLabel &&
      groupColumn.label !== aiPrimaryGroupingLabel
        ? {
            ...groupColumn,
            label: aiPrimaryGroupingLabel,
          }
        : groupColumn;
    if (groupColumnIndex === 0) {
      if (normalizedGroupColumn === groupColumn) {
        return orderedColumns;
      }
      return [normalizedGroupColumn, ...orderedColumns.slice(1)];
    }
    const remainingColumns = orderedColumns.filter(
      (_, index) => index !== groupColumnIndex,
    );
    return [normalizedGroupColumn, ...remainingColumns];
  }, [
    aiGroupingActive,
    aiPrimaryGroupingColumnKey,
    aiPrimaryGroupingLabel,
    orderedColumns,
  ]);
  const aiExpandGroups = aiResolvedResult?.ui?.expandGroups ?? true;
  const shouldApplyAiPluginRowFilter =
    aiApplyRowFilter &&
    !isRemoteDataMode &&
    !aiGroupingActive &&
    Array.isArray(aiResolvedResult?.matchedRowIds) &&
    aiResolvedResult.matchedRowIds.length > 0;
  const effectiveTreeConfig = useMemo<TreeConfig<T> | undefined>(() => {
    if (!aiGroupingActive) return tree;

    return {
      getId: (row: T) => {
        const record = row as Record<string, unknown>;
        const aiId = record[AI_TREE_ROW_ID_KEY];
        if (typeof aiId === "string" || typeof aiId === "number") {
          return aiId;
        }

        const candidate = record.id ?? record.key;
        if (typeof candidate === "string" || typeof candidate === "number") {
          return candidate;
        }

        return String(candidate ?? "");
      },
      getParentId: (row: T) => {
        const parentId = (row as Record<string, unknown>)[AI_TREE_PARENT_ID_KEY];
        return typeof parentId === "string" || typeof parentId === "number"
          ? parentId
          : undefined;
      },
      defaultExpanded: aiExpandGroups,
      expansionMode: "multiple",
      indentSize: tree?.indentSize ?? 16,
    };
  }, [aiExpandGroups, aiGroupingActive, tree]);
  const effectiveData = aiGroupingActive && aiGroupedTreeData ? aiGroupedTreeData : tableData;

  // Sorting
  const handleSort = (colKey: string) => {
    if (!sortable) return;
    if (sortConfig.key === colKey) {
      if (sortConfig.direction === "asc") {
        setSortConfig({ key: colKey, direction: "desc" });
      } else {
        setSortConfig({ key: "", direction: "asc" });
      }
      return;
    }
    setSortConfig({ key: colKey, direction: "asc" });
  };
  const treeEnabled = Boolean(
    effectiveTreeConfig &&
      ((typeof effectiveTreeConfig.childrenKey === "string" &&
        effectiveTreeConfig.childrenKey.trim().length > 0) ||
        typeof effectiveTreeConfig.getParentId === "function"),
  );
  const treeIndentSize = effectiveTreeConfig?.indentSize ?? 16;
  const treePlugin = useTreeFeaturePlugin<T>({
    tree: effectiveTreeConfig,
  });
  const filteringPlugin = useFilteringFeaturePlugin<T>({
    columnFilters: (isRemoteDataMode ? {} : activeFilters) as ColumnFilters,
    globalFilter: isRemoteDataMode ? "" : activeGlobalFilter,
    getValue,
    globalFilterMatcher: isRemoteDataMode ? undefined : standardGlobalFilterMatcher,
  });
  const aiSearchPlugin = useAISearchFeaturePlugin<T>({
    mode: searchMode,
    enabled: aiEnabled,
    status: aiSearchState.status,
    result: aiResolvedResult,
    error: aiSearchState.error,
    applyRowFilter: shouldApplyAiPluginRowFilter,
  });
  const sortingPlugin = useSortingFeaturePlugin<T>({
    sortConfig,
    enabled: sortable && !isRemoteDataMode,
    getValue,
  });
  const rowReorderPlugin = useRowReorderFeaturePlugin<T>({
    enabled: rowReorderable && !sortConfig.key && !treeEnabled && !isRemoteDataMode,
  });
  const paginationPlugin = usePaginationFeaturePlugin<T>({
    enabled: pagination && !isRemoteDataMode,
    currentPage,
    pageSize: rowsPerPage,
  });
  const rulesPlugin = useRulesPlugin<T>({
    data: tableData,
    rules,
    getRowId: resolveRowId,
    getValue,
  });
  const workflowPlugin = useWorkflowPlugin<T>({
    workflow,
    onStateChange,
    getValue,
  });
  const auditPlugin = useAuditPlugin<T>({
    audit,
    onAuditLog,
    onAuditLogsChange,
  });

  const builtInPlugins = useMemo<FeaturePlugin<T>[]>(
    () => [
      treePlugin,
      filteringPlugin,
      aiSearchPlugin,
      sortingPlugin,
      rowReorderPlugin,
      paginationPlugin,
      rulesPlugin,
      workflowPlugin,
      auditPlugin,
    ],
    [
      treePlugin,
      filteringPlugin,
      aiSearchPlugin,
      sortingPlugin,
      rowReorderPlugin,
      paginationPlugin,
      rulesPlugin,
      workflowPlugin,
      auditPlugin,
    ],
  );

  const extraPlugins = useMemo(
    () => (Array.isArray(plugins) ? plugins : []),
    [plugins],
  );

  const legacyPlugins = useMemo(
    () => extraPlugins.filter(isLegacyGridPlugin),
    [extraPlugins],
  );

  const normalizedPlugins = useMemo<FeaturePlugin<T>[]>(
    () => [
      ...builtInPlugins,
      ...extraPlugins
        .filter((plugin): plugin is FeaturePlugin<T> => !isLegacyGridPlugin(plugin)),
      ...legacyPlugins.map(adaptLegacyPlugin),
    ],
    [builtInPlugins, extraPlugins, legacyPlugins],
  );

  const orderedPlugins = useMemo(
    () => sortFeaturePlugins(normalizedPlugins),
    [normalizedPlugins],
  );

  const onDataChangeHandlers = useMemo(
    () =>
      orderedPlugins
        .map((plugin) => plugin.onDataChange)
        .filter(Boolean) as Array<(ctx: DataChangeContext<T>) => void>,
    [orderedPlugins],
  );

  const updateCell = useCallback(
    (
      rowId: string | number,
      columnKey: string,
      nextValue: unknown,
      source?: string,
    ) => {
      const targetRowId = String(rowId);
      const current = tableDataRef.current;
      const rowIndex = current.findIndex(
        (row, idx) => resolveRowId(row, idx) === targetRowId,
      );
      if (rowIndex === -1) return null;

      const previousRow = current[rowIndex];
      const oldValue = getValue(previousRow, columnKey);
      if (Object.is(oldValue, nextValue)) return null;

      const nextRow = setValue(previousRow, columnKey, nextValue) as T;

      setTableData((prev) =>
        prev.map((row, idx) => (idx === rowIndex ? nextRow : row)),
      );

      onDataChangeHandlers.forEach((handler) => {
        handler({
          rowId: targetRowId,
          columnKey,
          oldValue,
          newValue: nextValue,
          row: nextRow,
          previousRow,
          source,
        });
      });

      return { previousRow, nextRow };
    },
    [getValue, onDataChangeHandlers, resolveRowId],
  );

  const gridApi = useMemo<GridApi<T>>(
    () => ({
      getRowId: resolveRowId,
      getValue,
      updateCell,
    }),
    [getValue, resolveRowId, updateCell],
  );

  const { rows: viewRows, pluginApis: pluginApiMap } = useFeaturePipeline<T>({
    data: effectiveData,
    columns: renderColumns,
    plugins: orderedPlugins,
    options: props,
    api: gridApi,
  });

  const treeApi = treeEnabled
    ? ((pluginApiMap.tree as TreePluginApi | undefined) ?? undefined)
    : undefined;
  const rowReorderApi = pluginApiMap.rowReorder as
    | RowReorderPluginApi
    | undefined;
  const workflowApi = pluginApiMap.workflow as WorkflowPluginApi<T> | undefined;
  const workflowColumnKey = workflowApi?.columnKey ?? null;

  const paginationSnapshot = (
    pluginApiMap.pagination as
      | {
          getSnapshot?: () => {
            totalRows: number;
            currentPage: number;
            pageSize: number | "all";
            pageCount: number;
            startIndex: number;
            endIndex: number;
          };
        }
      | undefined
  )?.getSnapshot?.();

  const localTotalRowCount =
    paginationSnapshot?.totalRows ??
    (pluginApiMap.aiSearch as
      | { getFilteredCount?: () => number }
      | undefined
    )?.getFilteredCount?.() ??
    (pluginApiMap.filtering as { getFilteredCount?: () => number } | undefined)
      ?.getFilteredCount?.() ??
    effectiveData.length;
  const totalRowCount = isRemoteDataMode
    ? (typeof remoteTotalRows === "number" ? remoteTotalRows : tableData.length)
    : localTotalRowCount;
  const startIndex = isRemoteDataMode
    ? rowsPerPage === "all"
      ? totalRowCount > 0
        ? 0
        : -1
      : (currentPage - 1) * rowsPerPage
    : paginationSnapshot?.startIndex ?? (totalRowCount > 0 ? 0 : -1);
  const endIndex = isRemoteDataMode
    ? viewRows.length > 0 && startIndex >= 0
      ? startIndex + viewRows.length - 1
      : -1
    : paginationSnapshot?.endIndex ??
      (viewRows.length > 0 && startIndex >= 0 ? startIndex + viewRows.length - 1 : -1);
  const pageCount = isRemoteDataMode
    ? rowsPerPage === "all"
      ? totalRowCount > 0
        ? 1
        : 0
      : Math.ceil(totalRowCount / rowsPerPage) || 1
    : rowsPerPage === "all"
      ? totalRowCount > 0
        ? 1
        : 0
      : Math.ceil(totalRowCount / rowsPerPage) || 1;
  const currentPageDisplay = isRemoteDataMode
    ? currentPage
    : paginationSnapshot?.currentPage ?? currentPage;
  const effectiveRowsPerPage =
    rowsPerPage === "all" ? Math.max(totalRowCount, 1) : rowsPerPage;

  useEffect(() => {
    if (
      !pagination ||
      rowsPerPage === "all" ||
      effectiveLoading ||
      totalRowCount === 0
    ) {
      return;
    }

    const maxPage = Math.ceil(totalRowCount / rowsPerPage) || 1;
    if (currentPage > maxPage) {
      isUserAction.current = false;
      setCurrentPage(maxPage);
    }
  }, [currentPage, effectiveLoading, pagination, rowsPerPage, totalRowCount]);

  const pluginOverlays = useMemo(
    () => legacyPlugins.map((plugin) => plugin.hooks?.renderOverlay?.()),
    [legacyPlugins],
  );
  const pluginBelow = useMemo(
    () => legacyPlugins.map((plugin) => plugin.hooks?.renderBelow?.()),
    [legacyPlugins],
  );
  const recentAuditLogs = useMemo(() => {
    if (!showRecentEdits) return [];
    const auditApi = pluginApiMap.audit as
      | { getRecentLogs?: (limit?: number) => AuditLog[] }
      | undefined;
    return auditApi?.getRecentLogs?.(5) ?? [];
  }, [pluginApiMap.audit, showRecentEdits]);

  useImperativeHandle(
    ref,
    () => ({
      getAuditLogs: (
        pluginApiMap.audit as { getAuditLogs?: () => AuditLog[] } | undefined
      )?.getAuditLogs,
      clearAuditLogs: (
        pluginApiMap.audit as { clearAuditLogs?: () => void } | undefined
      )?.clearAuditLogs,
      getPlugin: (name: string) => pluginApiMap[name],
    }),
    [pluginApiMap],
  );

  const onCellRenderHooks = useMemo(
    () =>
      orderedPlugins
        .map((plugin) => plugin.onCellRender)
        .filter(Boolean) as Array<
        (ctx: CellRenderContext<T>) => CellRenderResult | void
      >,
    [orderedPlugins],
  );

  const mergeHandlers = useCallback(
    <E,>(...handlers: Array<((event: E) => void) | undefined>) => {
      const filtered = handlers.filter(Boolean) as Array<(event: E) => void>;
      if (filtered.length === 0) return undefined;
      return (event: E) => {
        filtered.forEach((handler) => handler(event));
      };
    },
    [],
  );

  const applyCellPlugins = useCallback(
    (ctx: CellRenderContext<T>) => {
      const classNames: string[] = [];
      const dataAttrs: Record<string, string | undefined> = {};
      const mouseEnterHandlers: Array<
        React.MouseEventHandler<HTMLTableCellElement>
      > = [];
      const mouseLeaveHandlers: Array<
        React.MouseEventHandler<HTMLTableCellElement>
      > = [];
      const clickHandlers: Array<
        React.MouseEventHandler<HTMLTableCellElement>
      > = [];
      const doubleClickHandlers: Array<
        React.MouseEventHandler<HTMLTableCellElement>
      > = [];
      let blockEdit = false;
      let renderFn: (inner: () => React.ReactNode) => React.ReactNode = (
        inner,
      ) => inner();

      onCellRenderHooks.forEach((hook) => {
        const result = hook(ctx);
        if (!result) return;
        if (result.className) classNames.push(result.className);
        if (result.dataAttrs) {
          Object.assign(dataAttrs, result.dataAttrs);
        }
        if (result.onMouseEnter) mouseEnterHandlers.push(result.onMouseEnter);
        if (result.onMouseLeave) mouseLeaveHandlers.push(result.onMouseLeave);
        if (result.onClick) clickHandlers.push(result.onClick);
        if (result.onDoubleClick)
          doubleClickHandlers.push(result.onDoubleClick);
        if (result.blockEdit) blockEdit = true;
        if (result.render) {
          const previous = renderFn;
          renderFn = (inner) => result.render?.(() => previous(inner));
        }
      });

      return {
        className: classNames.join(" "),
        dataAttrs,
        onMouseEnter: mergeHandlers(...mouseEnterHandlers),
        onMouseLeave: mergeHandlers(...mouseLeaveHandlers),
        onClick: mergeHandlers(...clickHandlers),
        onDoubleClick: mergeHandlers(...doubleClickHandlers),
        blockEdit,
        render: renderFn,
      };
    },
    [mergeHandlers, onCellRenderHooks],
  );

  // Resize column
  const handleResize = (
    colKey: string,
    e: React.MouseEvent,
    minWidth = 80,
    maxWidth = 500,
  ) => {
    if (!resizable) return;
    const startX = e.clientX;
    const currentWidth = columnWidths[colKey];

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaWidth = moveEvent.clientX - startX;
      const newWidth = Math.min(
        Math.max(currentWidth + deltaWidth, minWidth),
        maxWidth,
      );
      setColumnWidths((prev) => ({ ...prev, [colKey]: newWidth }));
    };

    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  // Reset column width to original on double click
  const handleResizeDoubleClick = (colKey: string) => {
    if (!resizable) return;
    setColumnWidths((prev) => ({
      ...prev,
      [colKey]: originalColumnWidths[colKey],
    }));
  };

  const handleDragStart = (e: React.DragEvent, colKey: string) => {
    // Don't start drag if clicking on resize handle or filter icon
    const target = e.target as HTMLElement;

    // Check if we're on the resize handle or any of its children
    if (
      target.hasAttribute("data-resize-handle") ||
      target.closest("[data-resize-handle]") ||
      target.hasAttribute("data-filter-icon") ||
      target.closest("[data-filter-icon]")
    ) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    draggedColumn.current = colKey;
    isDragging.current = true;
    e.dataTransfer.effectAllowed = "move";

    // Make the drag image semi-transparent
    const headerElement = e.currentTarget as HTMLElement;
    headerElement.style.opacity = "0.5";
  };

  const handleDragOver = (e: React.DragEvent, colKey: string) => {
    e.preventDefault();
    if (!isDragging.current) return;
    dragOverColumn.current = colKey;
  };

  const handleDrop = (e: React.DragEvent, targetColKey: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedColumn.current || draggedColumn.current === targetColKey) {
      draggedColumn.current = null;
      dragOverColumn.current = null;
      isDragging.current = false;
      return;
    }

    const newOrder = [...columnOrder];
    const draggedIdx = newOrder.indexOf(draggedColumn.current);
    const targetIdx = newOrder.indexOf(targetColKey);

    // Remove dragged column and insert at target position
    newOrder.splice(draggedIdx, 1);
    newOrder.splice(targetIdx, 0, draggedColumn.current);

    setColumnOrder(newOrder);
    draggedColumn.current = null;
    dragOverColumn.current = null;
    isDragging.current = false;
  };

  const handleDragEnd = (e: React.DragEvent) => {
    // Reset opacity
    const headerElement = e.currentTarget as HTMLElement;
    headerElement.style.opacity = "1";

    // Don't immediately clear the refs - let the global drop handler do its job first
    setTimeout(() => {
      draggedColumn.current = null;
      dragOverColumn.current = null;
      isDragging.current = false;
    }, 150);
  };

  // Filters
  const toggleFilterValue = (filterKey: string, value: string) => {
    setActiveFilters((prev) => {
      const selected = prev[filterKey] || [];
      return {
        ...prev,
        [filterKey]: selected.includes(value)
          ? selected.filter((v) => v !== value)
          : [...selected, value],
      };
    });
  };

  const handleSelectAll = (colKey: string, options: string[]) => {
    const allSelected = (activeFilters[colKey] || []).length === options.length;
    setActiveFilters((prev) => ({
      ...prev,
      [colKey]: allSelected ? [] : options,
    }));
  };

  const getUniqueValues = (colKey: string): string[] => {
    if (!tableData.length) return [];
    const values = tableData.flatMap((row) => {
      const value = getValue(row, colKey);
      if (Array.isArray(value)) return value.map((v) => v?.name || String(v));
      return value ? [String(value)] : [];
    });
    return [...new Set(values)];
  };

  const canReorderRows =
    rowReorderable && !sortConfig.key && !treeEnabled && !isRemoteDataMode;
  const showRowHandle = rowReorderable && showRowDragHandle && !treeEnabled;
  const rowHandleWidth = 36;

  const cleanupRowDrag = () => {
    draggedRowId.current = null;
    isRowDragging.current = false;
    lastReorderTargetRef.current = null;
    setDragOverRowId(null);
    setDraggingRowId(null);
  };

  const handleRowDragStart = (e: React.DragEvent, rowId: string) => {
    if (!canReorderRows) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        "button, a, input, select, textarea, [data-row-no-drag]",
      ) &&
      !target.closest("[data-row-drag-handle]")
    ) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    draggedRowId.current = rowId;
    isRowDragging.current = true;
    setDraggingRowId(rowId);
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", rowId);
    } catch {
      // noop
    }
  };

  const handleRowDragOver = (e: React.DragEvent, rowId: string) => {
    if (!isRowDragging.current || !canReorderRows || !draggedRowId.current) {
      return;
    }
    e.preventDefault();
    if (dragOverRowId !== rowId) {
      setDragOverRowId(rowId);
    }

    const sourceRowId = draggedRowId.current;
    if (sourceRowId === rowId) return;
    if (lastReorderTargetRef.current === rowId) return;
    lastReorderTargetRef.current = rowId;

    flipPositionsRef.current = captureRowPositions();
    rowReorderApi?.moveRow(sourceRowId, rowId);
  };

  const handleRowDrop = (e: React.DragEvent, targetRowId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedRowId.current || draggedRowId.current === targetRowId) {
      cleanupRowDrag();
      return;
    }

    if (lastReorderTargetRef.current === targetRowId) {
      cleanupRowDrag();
      return;
    }

    const sourceRowId = draggedRowId.current;
    flipPositionsRef.current = captureRowPositions();
    rowReorderApi?.moveRow(sourceRowId, targetRowId);

    cleanupRowDrag();
  };

  const handleRowDragEnd = () => {
    cleanupRowDrag();
  };

  const hideRuleTooltip = useCallback(() => {
    setRuleTooltip(null);
  }, []);

  const showRuleTooltip = useCallback(
    (
      event: React.MouseEvent<HTMLElement>,
      message: string,
      action: RuleTooltipTone,
    ) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const viewportWidth =
        typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
      const tooltipWidth = 280;
      const gutter = 12;
      const rawLeft = rect.left + window.scrollX;
      const maxLeft = window.scrollX + viewportWidth - tooltipWidth - gutter;
      const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));

      setRuleTooltip({
        message,
        action,
        top: rect.bottom + window.scrollY + 8,
        left: clampedLeft,
      });
    },
    [],
  );

  const closeWorkflowPopover = useCallback(() => {
    setWorkflowPopover(null);
  }, []);

  const openWorkflowPopover = useCallback(
    (
      event: React.MouseEvent<HTMLElement>,
      rowId: string,
      columnKey: string,
      row: T,
    ) => {
      if (!workflowApi || !workflowColumnKey) return;
      if (columnKey !== workflowColumnKey) return;

      const currentState = workflowApi.getState(row);
      const options = workflowApi.getAllowedTransitions(currentState);
      if (!workflowApi.allowTransitions || options.length === 0 || !currentState) {
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const viewportWidth =
        typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
      const popoverWidth = 220;
      const gutter = 12;
      const rawLeft = rect.left + window.scrollX;
      const maxLeft = window.scrollX + viewportWidth - popoverWidth - gutter;
      const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));

      setWorkflowPopover((prev) => {
        if (
          prev &&
          prev.rowId === rowId &&
          prev.columnKey === columnKey
        ) {
          return null;
        }
        return {
          rowId,
          columnKey,
          currentState,
          options,
          top: rect.bottom + window.scrollY + 8,
          left: clampedLeft,
        };
      });
    },
    [workflowApi, workflowColumnKey],
  );

  const beginCellEdit = (rowId: string, columnKey: string, value: unknown) => {
    setEditingCell({ rowId, column: columnKey });
    setEditingValue(value === null || value === undefined ? "" : String(value));
  };

  const cancelCellEdit = () => {
    setEditingCell(null);
  };

  const commitCellEdit = (rowId: string, columnKey: string) => {
    const targetRow = tableData.find(
      (row, idx) => resolveRowId(row, idx) === rowId,
    );

    if (!targetRow) {
      setEditingCell(null);
      return;
    }

    const oldValue = getValue(targetRow, columnKey);
    const newValue = coerceValue(editingValue, oldValue);

    if (Object.is(oldValue, newValue)) {
      setEditingCell(null);
      return;
    }

    updateCell(rowId, columnKey, newValue, "edit");

    setEditingCell(null);
  };

  const handleFilterIconClick = (
    e: React.MouseEvent<SVGSVGElement, MouseEvent>,
    colKey: string,
  ) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
    const popoverWidth = 220; // minWidth(200) + padding; used for clamping
    const gutter = 12;
    const rawLeft = rect.left + window.scrollX;
    const maxLeft = window.scrollX + viewportWidth - popoverWidth - gutter;
    const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));
    setPopoverPosition({
      top: rect.bottom + window.scrollY + 4,
      left: clampedLeft,
    });
    setOpenFilterCol(openFilterCol === colKey ? null : colKey);
  };

  const removeChip = (colKey: string, value: string) => {
    setActiveFilters((prev) => ({
      ...prev,
      [colKey]: prev[colKey].filter((v) => v !== value),
    }));
  };

  const clearAllFilters = () => {
    setActiveFilters({});
    isUserAction.current = true; // User action
    setCurrentPage(1);
  };

  // Update setCurrentPage to track user actions
  const handlePageChange = (newPage: number | ((prev: number) => number)) => {
    isUserAction.current = true; // Mark as user action
    setCurrentPage(newPage);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setOpenFilterCol(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!workflowPopover) return;
    const handleViewportChange = () => closeWorkflowPopover();

    if (scrollContainer) {
      scrollContainer.addEventListener("scroll", handleViewportChange, {
        passive: true,
      });
    }
    window.addEventListener("scroll", handleViewportChange, { passive: true });
    window.addEventListener("resize", handleViewportChange);

    return () => {
      if (scrollContainer) {
        scrollContainer.removeEventListener("scroll", handleViewportChange);
      }
      window.removeEventListener("scroll", handleViewportChange);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [closeWorkflowPopover, scrollContainer, workflowPopover]);

  useEffect(() => {
    if (!workflowPopover) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".rg-workflow-popover")) return;
      closeWorkflowPopover();
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [closeWorkflowPopover, workflowPopover]);

  useEffect(() => {
    if (!ruleTooltip) return;
    const handleViewportChange = () => hideRuleTooltip();

    if (scrollContainer) {
      scrollContainer.addEventListener("scroll", handleViewportChange, {
        passive: true,
      });
    }
    window.addEventListener("scroll", handleViewportChange, { passive: true });
    window.addEventListener("resize", handleViewportChange);

    return () => {
      if (scrollContainer) {
        scrollContainer.removeEventListener("scroll", handleViewportChange);
      }
      window.removeEventListener("scroll", handleViewportChange);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [hideRuleTooltip, ruleTooltip, scrollContainer]);

  // Add global drop handler to catch drops outside table
  useEffect(() => {
    const handleGlobalDrop = (e: DragEvent) => {
      e.preventDefault();

      if (!tableRef.current || !draggedColumn.current || !isDragging.current) {
        return;
      }

      const tableRect = tableRef.current.getBoundingClientRect();
      const dropX = e.clientX;
      const dropY = e.clientY;

      const padding = 50; // Increased padding for easier removal
      const isOutside =
        dropX < tableRect.left - padding ||
        dropX > tableRect.right + padding ||
        dropY < tableRect.top - padding ||
        dropY > tableRect.bottom + padding;

      if (isOutside) {
        const columnToRemove = draggedColumn.current;
        setColumnOrder((prevOrder) => {
          const newOrder = prevOrder.filter((key) => key !== columnToRemove);
          return newOrder;
        });

        // Clean up
        draggedColumn.current = null;
        dragOverColumn.current = null;
        isDragging.current = false;
      }
    };

    const handleGlobalDragOver = (e: DragEvent) => {
      if (isDragging.current) {
        e.preventDefault();
      }
    };

    document.addEventListener("drop", handleGlobalDrop, true); // Use capture phase
    document.addEventListener("dragover", handleGlobalDragOver, true);

    return () => {
      document.removeEventListener("drop", handleGlobalDrop, true);
      document.removeEventListener("dragover", handleGlobalDragOver, true);
    };
  }, []);

  const aiSearchPluginApi = pluginApiMap.aiSearch as
    | AISearchFeaturePluginApi
    | undefined;
  const searchInputValue =
    searchMode === "ai" ? aiQuery : effectiveStandardSearchTerm;
  const standardSearchPlaceholder = searchConfig.standardPlaceholder ?? "Search…";
  const aiSearchPlaceholderBase =
    aiConfig?.placeholder ??
    searchConfig.aiPlaceholder ??
    "Ask AI to explain or analyze this dataset…";
  const activeAiPlaceholderPrompt =
    aiPlaceholderPrompts[aiPlaceholderPromptIndex] ?? aiSearchPlaceholderBase;
  const showAnimatedAiPlaceholder =
    showBuiltInSearchToolbar &&
    aiEnabled &&
    searchMode === "ai" &&
    aiQuery.trim().length === 0 &&
    activeAiPlaceholderPrompt.trim().length > 0;
  const aiRunButtonLabel = aiConfig?.runButtonLabel ?? "Run AI";
  const showAiResultPanel =
    aiEnabled &&
    searchMode === "ai" &&
    (aiSearchState.status !== "idle" ||
      Boolean(aiResolvedResult) ||
      Boolean(aiSearchState.error));
  const showGroupedMetricsPanel =
    aiResolvedResult?.ui?.showGroupedMetricsPanel ?? true;
  const aiPresentationMode =
    aiResolvedResult?.ui?.presentation ?? aiResolvedResult?.plan?.presentation ?? "table";
  const shouldRenderPivotGroupedMetrics = aiPresentationMode === "pivot";
  const aiPivotGroupLabels = useMemo(() => {
    if (!shouldRenderPivotGroupedMetrics) return null;

    const candidates = [
      ...(Array.isArray(aiResolvedResult?.ui?.groupByLevels)
        ? aiResolvedResult.ui.groupByLevels
        : []),
      ...(typeof aiResolvedResult?.ui?.groupBy === "string"
        ? [aiResolvedResult.ui.groupBy]
        : []),
      ...(typeof aiResolvedResult?.groupedMetrics?.[0]?.groupBy === "string"
        ? [aiResolvedResult.groupedMetrics[0].groupBy]
        : []),
    ];

    const uniqueKeys = Array.from(
      new Set(candidates.map((value) => value.trim()).filter((value) => value.length > 0)),
    );
    if (uniqueKeys.length === 0) return null;

    return uniqueKeys.map((key) => {
      const match = orderedColumns.find((column) => String(column.key) === key);
      return match?.label ?? key;
    });
  }, [aiResolvedResult, orderedColumns, shouldRenderPivotGroupedMetrics]);
  const aiPlanExecutionMetadata = isRecordValue(
    aiResolvedResult?.metadata?.planExecution,
  )
    ? (aiResolvedResult.metadata?.planExecution as Record<string, unknown>)
    : null;
  const aiServerPlanExecutionMetadata = isRecordValue(
    aiResolvedResult?.metadata?.serverPlanExecution,
  )
    ? (aiResolvedResult.metadata?.serverPlanExecution as Record<string, unknown>)
    : null;
  const aiServerExecutionAuthoritative =
    aiServerPlanExecutionMetadata?.authoritative === true;
  const aiServerExecutionApproximate =
    aiServerPlanExecutionMetadata?.approximate === true;
  const aiRequestedPresentation =
    typeof aiPlanExecutionMetadata?.requestedPresentation === "string"
      ? aiPlanExecutionMetadata.requestedPresentation
      : null;
  const aiAppliedPresentation =
    typeof aiPlanExecutionMetadata?.appliedPresentation === "string"
      ? aiPlanExecutionMetadata.appliedPresentation
      : null;
  const aiPresentationReason =
    typeof aiPlanExecutionMetadata?.presentationReason === "string"
      ? aiPlanExecutionMetadata.presentationReason
      : null;
  const aiResolutionMode =
    typeof aiResolvedResult?.metadata?.resolution === "string"
      ? aiResolvedResult.metadata.resolution
      : null;
  const aiQualityScore =
    typeof aiResolvedResult?.metadata?.qualityScore === "number" &&
    Number.isFinite(aiResolvedResult.metadata.qualityScore)
      ? aiResolvedResult.metadata.qualityScore
      : null;
  const aiQualityBlockers = Array.isArray(
    aiResolvedResult?.metadata?.qualityBlockers,
  )
    ? aiResolvedResult.metadata.qualityBlockers
        .filter(
          (blocker): blocker is string =>
            typeof blocker === "string" && blocker.trim().length > 0,
        )
        .map((blocker) => blocker.replace(/_/g, " "))
    : [];
  const aiMatchedCount = aiResolvedResult?.matchedRowIds?.length;
  const aiFilteredCount = aiSearchPluginApi?.getFilteredCount?.();
  const remoteQueryDurationMs =
    isRemoteDataMode &&
    remoteMetadata &&
    typeof remoteMetadata.queryMs === "number" &&
    Number.isFinite(remoteMetadata.queryMs)
      ? remoteMetadata.queryMs
      : null;
  const remoteDatasetRows =
    isRemoteDataMode &&
    remoteMetadata &&
    typeof remoteMetadata.datasetRows === "number" &&
    Number.isFinite(remoteMetadata.datasetRows)
      ? remoteMetadata.datasetRows
      : null;

  const handleSearchInputChange = (value: string) => {
    if (searchMode === "ai") {
      setAiQuery(value);
      return;
    }
    searchConfig.standard?.onQueryChange?.(value);
    if (!isStandardSearchControlled) {
      setStandardSearchTerm(value);
    }
    isUserAction.current = true;
    setCurrentPage(1);
  };

  const runAISearch = useCallback(() => {
    isUserAction.current = true;
    setCurrentPage(1);
    void aiSearchController.runSearch();
  }, [aiSearchController]);

  const handleSearchModeChange = (mode: SearchMode) => {
    if (mode === searchMode) return;
    isUserAction.current = true;
    setCurrentPage(1);
    setSearchMode(mode);
  };
  const clearAiSearchResult = useCallback(() => {
    aiSearchController.reset();
    setAiQuery("");
    isUserAction.current = true;
    setCurrentPage(1);
  }, [aiSearchController]);

  return (
    <div
      className={`rg-grid overflow-x-hidden${
        themeProp
          ? ` rg-theme-${themeProp}`
          : effectiveShowThemeSwitch
            ? ` rg-theme-${theme}`
            : ""
      }`}
    >
      <div ref={containerRef} className="w-full relative">
        {/* Search */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-2 sm:gap-3 mt-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            {showBuiltInSearchToolbar && (
              <>
                {allowSearchModeToggle && (
                  <div className="rg-ai-mode-toggle inline-flex rounded-lg border border-grey-100 overflow-hidden bg-white">
                    <button
                      type="button"
                      className={`px-3 py-2 text-xs font-medium transition-colors ${
                        searchMode === "standard"
                          ? "bg-primary-100 text-primary-600"
                          : "text-grey-300 hover:text-dark-200 hover:bg-white-200"
                      }`}
                      onClick={() => handleSearchModeChange("standard")}
                    >
                      Standard
                    </button>
                    <button
                      type="button"
                      className={`px-3 py-2 text-xs font-medium transition-colors ${
                        searchMode === "ai"
                          ? "bg-primary-100 text-primary-600"
                          : "text-grey-300 hover:text-dark-200 hover:bg-white-200"
                      }`}
                      onClick={() => handleSearchModeChange("ai")}
                    >
                      AI
                    </button>
                  </div>
                )}
                <div className="relative flex-1 min-w-[220px] w-full sm:max-w-xl">
                  <Input
                    value={searchInputValue}
                    placeholder={
                      searchMode === "ai"
                        ? showAnimatedAiPlaceholder
                          ? ""
                          : aiSearchPlaceholderBase
                        : standardSearchPlaceholder
                    }
                    className="rg-search-input bg-white rounded-lg border border-grey-100 py-2 text-xs sm:text-sm outline-none transition-colors hover:border-grey-200 focus:border-primary-400 dark:bg-slate-950 dark:border-slate-800 relative z-0"
                    onChange={(e) => handleSearchInputChange(e.target.value)}
                  />
                  {showAnimatedAiPlaceholder && (
                    <span className="rg-ai-animated-placeholder pointer-events-none absolute left-3 right-3 top-1/2 -translate-y-1/2 overflow-hidden whitespace-nowrap text-ellipsis">
                      {activeAiPlaceholderPrompt}
                    </span>
                  )}
                </div>
                {searchMode === "ai" && aiEnabled && (
                  <>
                    <label className="flex items-center gap-2">
                      <span className="text-xs text-grey-300 font-medium">Model</span>
                      <select
                        value={selectedAiModel}
                        onChange={(event) => setSelectedAiModel(event.target.value)}
                        className="rg-ai-model-select h-9 rounded-lg border border-grey-100 bg-white px-2.5 text-xs text-dark-200 outline-none transition-colors hover:border-grey-200 focus:border-primary-400"
                      >
                        {aiModels.map((model) => (
                          <option key={model.id} value={model.id}>
                            {model.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={runAISearch}
                      disabled={aiSearchState.status === "running"}
                      className="rg-ai-run-button inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-primary-300 bg-primary-100 text-primary-600 text-xs font-medium transition-colors hover:bg-primary-200 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <Sparkles size={14} />
                      {aiSearchState.status === "running"
                        ? "Running…"
                        : aiRunButtonLabel}
                    </button>
                    <span className="text-[11px] text-grey-300">
                      Click <strong>{aiRunButtonLabel}</strong> to apply AI results.
                    </span>
                  </>
                )}
              </>
            )}
            {searchRightSideElement}
            {/* Theme switch — hidden when external theme wrapper is detected */}
            {effectiveShowThemeSwitch && (
              <DarkLightModeSwitch
                theme={theme}
                onChange={setTheme}
                persist={false}
                syncWithDocumentClass={false}
              />
            )}
          </div>
        </div>

        {showAiResultPanel && (
          <div className="rg-ai-result-panel mb-4 rounded-xl border border-grey-100 bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-primary-500" />
                <div>
                  <p className="text-xs font-semibold text-dark-200">AI Search</p>
                  <p className="text-[11px] text-grey-300">
                    {selectedAiModel}
                    {aiSearchState.query ? ` · ${aiSearchState.query}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="text-[11px] text-grey-300 hover:text-dark-200 underline underline-offset-2"
                onClick={clearAiSearchResult}
              >
                Clear AI result
              </button>
            </div>

            {aiSearchState.status === "running" && (
              <p className="mt-3 text-xs text-grey-300">
                Analyzing dataset and generating insights…
              </p>
            )}

            {aiSearchState.error && (
              <p className="mt-3 text-xs text-red-600">{aiSearchState.error}</p>
            )}

            {aiResolvedResult?.summary && (
              <p className="mt-3 text-sm text-dark-200 leading-relaxed">
                {aiResolvedResult.summary}
              </p>
            )}

            {aiResolvedResult?.explanation && (
              <p className="mt-2 text-xs text-grey-300 leading-relaxed">
                {aiResolvedResult.explanation}
              </p>
            )}
            {aiResolutionMode === "smart-fallback" && (
              <p className="mt-2 text-[11px] text-amber-600">
                Deterministic fallback was applied
                {typeof aiQualityScore === "number"
                  ? ` (quality score: ${aiQualityScore})`
                  : ""}
                {aiQualityBlockers.length > 0
                  ? ` due to: ${aiQualityBlockers.join(", ")}.`
                  : "."}
              </p>
            )}

            {aiResolvedResult?.plan && (
              <p className="mt-2 text-[11px] text-grey-300">
                Applied plan: {formatAIQueryPlanSummary(aiResolvedResult.plan)}
              </p>
            )}

            {typeof aiMatchedCount === "number" && (
              <p className="mt-2 text-[11px] text-grey-300">
                Matched rows: {aiMatchedCount}
                {typeof aiFilteredCount === "number"
                  ? ` · Visible rows after hierarchy merge: ${aiFilteredCount}`
                  : ""}
              </p>
            )}
            {isRemoteDataMode && (remoteQueryDurationMs !== null || remoteDatasetRows !== null) && (
              <p className="mt-1 text-[11px] text-grey-300">
                Remote execution
                {remoteQueryDurationMs !== null ? ` · ${remoteQueryDurationMs}ms` : ""}
                {remoteDatasetRows !== null
                  ? ` · dataset size: ${remoteDatasetRows.toLocaleString()} rows`
                  : ""}
              </p>
            )}
            {isRemoteDataMode && aiServerExecutionAuthoritative && (
              <p className="mt-1 text-[11px] text-grey-300">
                AI result source: server-side authoritative plan execution
                {aiServerExecutionApproximate ? " (approximate due to row cap)." : "."}
              </p>
            )}
            {aiAppliedPresentation && (
              <p className="mt-1 text-[11px] text-grey-300">
                Layout:{" "}
                <strong>
                  {aiRequestedPresentation &&
                  aiRequestedPresentation !== aiAppliedPresentation
                    ? `${aiRequestedPresentation} -> ${aiAppliedPresentation}`
                    : aiAppliedPresentation}
                </strong>
                {aiPresentationReason ? ` · ${aiPresentationReason}` : ""}
              </p>
            )}

            {aiGroupingActive && aiPrimaryGroupingColumnKey && (
              <p className="mt-1 text-[11px] text-grey-300">
                Tree accordion grouping is active by{" "}
                <strong>
                  {Array.isArray(aiGroupingColumnLabels) &&
                  aiGroupingColumnLabels.length > 1
                    ? aiGroupingColumnLabels.join(" -> ")
                    : aiPrimaryGroupingLabel ?? aiPrimaryGroupingColumnKey}
                </strong>
                .
              </p>
            )}
            {!aiGroupingActive &&
              shouldRenderPivotGroupedMetrics &&
              Array.isArray(aiPivotGroupLabels) &&
              aiPivotGroupLabels.length > 0 && (
                <p className="mt-1 text-[11px] text-grey-300">
                  Pivot view is active by{" "}
                  <strong>{aiPivotGroupLabels.join(" -> ")}</strong>.
                </p>
              )}

            {Array.isArray(aiResolvedResult?.insights) &&
              aiResolvedResult.insights.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-dark-200 mb-1">Insights</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {aiResolvedResult.insights.map((insight, index) => (
                      <li key={`${insight}-${index}`} className="text-xs text-grey-300">
                        {insight}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            {showGroupedMetricsPanel &&
              Array.isArray(aiResolvedResult?.groupedMetrics) &&
              aiResolvedResult.groupedMetrics.length > 0 && (
                <div className="mt-3 space-y-3">
                  {aiResolvedResult.groupedMetrics.map((section, sectionIndex) => {
                    const metricHeaders = Array.from(
                      new Map(
                        section.rows
                          .flatMap((row) => row.metrics ?? [])
                          .map((metric) => [metric.key, metric]),
                      ).values(),
                    );

                    return (
                      <div
                        key={`${section.groupBy}-${sectionIndex}`}
                        className="rounded-lg border border-grey-100 bg-white-200 p-3"
                      >
                        <p className="text-xs font-semibold text-dark-200">
                          {section.title || `Group by ${section.groupBy}`}
                        </p>
                        {shouldRenderPivotGroupedMetrics ? (
                          <div className="mt-2 overflow-x-auto rounded-md border border-grey-100 bg-white">
                            <table className="min-w-full text-xs">
                              <thead>
                                <tr className="border-b border-grey-100 bg-white-150">
                                  <th className="px-3 py-2 text-left font-semibold text-dark-200">
                                    {section.groupBy}
                                  </th>
                                  <th className="px-3 py-2 text-left font-semibold text-dark-200">
                                    Rows
                                  </th>
                                  {metricHeaders.map((metricHeader) => (
                                    <th
                                      key={`pivot-header-${metricHeader.key}`}
                                      className="px-3 py-2 text-left font-semibold text-dark-200"
                                    >
                                      {metricHeader.label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {section.rows.map((groupRow, rowIndex) => {
                                  const metricMap = new Map(
                                    (groupRow.metrics ?? []).map((metric) => [
                                      metric.key,
                                      metric,
                                    ]),
                                  );
                                  return (
                                    <tr
                                      key={`pivot-row-${groupRow.key}-${rowIndex}`}
                                      className="border-b border-grey-100 last:border-b-0"
                                    >
                                      <td className="px-3 py-2 text-dark-200 font-medium">
                                        {groupRow.label || groupRow.key}
                                      </td>
                                      <td className="px-3 py-2 text-grey-300">
                                        {typeof groupRow.count === "number"
                                          ? groupRow.count
                                          : "-"}
                                      </td>
                                      {metricHeaders.map((metricHeader) => {
                                        const metric = metricMap.get(metricHeader.key);
                                        return (
                                          <td
                                            key={`pivot-cell-${groupRow.key}-${metricHeader.key}`}
                                            className="px-3 py-2 text-grey-300"
                                          >
                                            {metric ? formatAIMetricValue(metric) : "-"}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="mt-2 space-y-2">
                            {section.rows.map((groupRow, rowIndex) => (
                              <div
                                key={`${groupRow.key}-${rowIndex}`}
                                className="rounded-md border border-grey-100 bg-white px-3 py-2"
                              >
                                <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
                                  <span className="text-xs font-medium text-dark-200">
                                    {groupRow.label || groupRow.key}
                                  </span>
                                  {typeof groupRow.count === "number" && (
                                    <span className="text-[11px] text-grey-300">
                                      Rows: {groupRow.count}
                                    </span>
                                  )}
                                </div>
                                {Array.isArray(groupRow.metrics) &&
                                  groupRow.metrics.length > 0 && (
                                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                                      {groupRow.metrics.map((metric, metricIndex) => (
                                        <span
                                          key={`${metric.key}-${metricIndex}`}
                                          className="text-[11px] text-grey-300"
                                        >
                                          {metric.label}: {formatAIMetricValue(metric)}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
          </div>
        )}

        {/* Active Filter Chips */}
        {Object.entries(activeFilters).some(
          ([_, values]) => values.length > 0,
        ) && (
          <div className="flex flex-wrap gap-2 mb-3 items-center">
            {Object.entries(activeFilters).map(([colKey, values]) =>
              values.map((val) => (
                <span
                  key={`${colKey}-${val}`}
                  className="inline-flex items-center gap-1.5 bg-primary-100 text-primary-600 border border-primary-200 px-2.5 py-0.5 rounded-full text-xs font-medium"
                >
                  <span>
                    {safeColumns.find((c) => String(c.key) === colKey)?.label ||
                      colKey}
                    : {val}
                  </span>
                  <button
                    aria-label={`Remove filter ${val}`}
                    className="rounded-full hover:bg-primary-200 transition-colors p-0.5 cursor-pointer"
                    onClick={() => removeChip(colKey, val)}
                  >
                    <X size={11} />
                  </button>
                </span>
              )),
            )}
            <button
              onClick={clearAllFilters}
              className="text-xs text-grey-300 hover:text-dark-300 font-medium transition-colors underline underline-offset-2 ml-1"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Table Card: table + pagination unified */}
        <div className="rounded-xl border border-grey-100 shadow-sm overflow-hidden bg-[var(--rg-bg-surface)]">
          <div
            ref={tableRef}
            className="w-full relative overflow-y-auto overflow-x-hidden overscroll-contain bg-[var(--rg-bg-surface)]"
            style={{
              maxHeight: resolvedMaxBodyHeight,
              WebkitOverflowScrolling: "touch",
              touchAction: "pan-y",
            }}
          >
            <div
              className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              <table className="table-fixed min-w-full w-max sm:w-full">
                <colgroup>
                  {showRowHandle && (
                    <col
                      style={{
                        width: `${rowHandleWidth}px`,
                        minWidth: `${rowHandleWidth}px`,
                      }}
                    />
                  )}
                  {renderColumns.map((col, idx) => {
                    const baseWidth = columnWidths[col.key as string];
                    if (idx === renderColumns.length - 1) {
                      return (
                        <col
                          key={String(col.key)}
                          style={{
                            width: "auto",
                            minWidth: `${col.minWidth || 80}px`,
                          }}
                        />
                      );
                    }
                    return (
                      <col
                        key={String(col.key)}
                        style={{
                          width: `${baseWidth}px`,
                          minWidth: `${col.minWidth || 80}px`,
                        }}
                      />
                    );
                  })}
                </colgroup>
                <thead className="sticky top-0 z-20">
                  <tr className="bg-white-200 text-left border-b border-grey-100">
                    {showRowHandle && (
                      <th
                        className="px-2 sm:px-3 py-2.5 sm:py-3 text-center text-grey-300"
                        aria-label="Reorder"
                      >
                        <GripVertical
                          size={14}
                          className="inline-block text-[var(--rg-text-subtle)]"
                        />
                        <span className="sr-only">Reorder</span>
                      </th>
                    )}
                    {renderColumns.map((col) => (
                      <th
                        key={String(col.key)}
                        className={`relative whitespace-nowrap overflow-hidden ${
                          dragOverColumn.current === String(col.key) &&
                          isDragging.current
                            ? "bg-primary-100"
                            : ""
                        }`}
                        style={{
                          minWidth: `${col.minWidth || 80}px`,
                          maxWidth: `${col.maxWidth || 500}px`,
                        }}
                        draggable
                        onDragStart={(e) => handleDragStart(e, String(col.key))}
                        onDragOver={(e) => handleDragOver(e, String(col.key))}
                        onDrop={(e) => handleDrop(e, String(col.key))}
                        onDragEnd={handleDragEnd}
                      >
                        <div className="group flex justify-between items-center px-3 sm:px-4 py-2.5 sm:py-3 cursor-move">
                          <div
                            className={`flex items-center gap-1.5 truncate flex-1 min-w-0 ${
                              col.sortable !== false
                                ? "cursor-pointer select-none"
                                : ""
                            } ${
                              col.align === "center"
                                ? "justify-center"
                                : col.align === "right"
                                  ? "justify-end"
                                  : ""
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (col.sortable !== false) {
                                handleSort(String(col.key));
                              }
                            }}
                          >
                            <span className="truncate text-[11px] sm:text-xs font-semibold text-grey-300 uppercase tracking-wider">
                              {col.label}
                            </span>
                            {sortable && col.sortable !== false ? (
                              sortConfig.key === String(col.key) ? (
                                sortConfig.direction === "asc" ? (
                                  <ArrowUp
                                    size={13}
                                    className="text-primary-400 flex-shrink-0"
                                  />
                                ) : (
                                  <ArrowDown
                                    size={13}
                                    className="text-primary-400 flex-shrink-0"
                                  />
                                )
                              ) : (
                                <ArrowUp
                                  size={13}
                                  className="text-grey-200 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                                />
                              )
                            ) : null}
                          </div>
                          {col.showFilter && (
                            <div
                              data-filter-icon
                              className="flex-shrink-0 mr-4 sm:mr-5 ml-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ListFilter
                                size={14}
                                className={`cursor-pointer transition-colors ${
                                  (activeFilters[String(col.key)] || [])
                                    .length > 0
                                    ? "text-primary-400"
                                    : "text-grey-300 hover:text-dark-300"
                                }`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleFilterIconClick(e, String(col.key));
                                }}
                              />
                            </div>
                          )}
                        </div>
                        {col.resizable !== false && (
                          <div
                            data-resize-handle
                            className="absolute top-0 right-0 h-full w-4 flex items-center justify-center cursor-col-resize z-10 hover:bg-grey-100 transition-colors"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleResize(
                                String(col.key),
                                e,
                                col.minWidth || 80,
                                col.maxWidth || 500,
                              );
                            }}
                            onDoubleClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleResizeDoubleClick(String(col.key));
                            }}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            onDragStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            title="Drag to resize · double-click to reset"
                            draggable={false}
                          >
                            <Tally1
                              size={16}
                              className="text-grey-200 pointer-events-none"
                            />
                          </div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-grey-100">
                  {effectiveLoading ? (
                    [...Array(effectiveRowsPerPage)].map((_, i) => (
                      <tr key={`skeleton-${i}`} className="animate-pulse">
                        {showRowHandle && (
                          <td className="px-2 sm:px-3 py-2.5 sm:py-3.5">
                            <div className="h-3 w-3 rounded-full bg-grey-100" />
                          </td>
                        )}
                        {renderColumns.map((_, idx) => (
                          <td
                            key={idx}
                            className="px-3 sm:px-4 py-2.5 sm:py-3.5"
                          >
                            <div
                              className={`h-3.5 bg-grey-100 rounded-full ${
                                idx % 4 === 0
                                  ? "w-2/5"
                                  : idx % 4 === 1
                                    ? "w-3/4"
                                    : idx % 4 === 2
                                      ? "w-1/2"
                                      : "w-2/3"
                              }`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : viewRows.length > 0 ? (
                    viewRows.map((viewRow, rowIndex) => {
                      const row = viewRow.original;
                      const rowId = String(viewRow.id);
                      const rowIsAiGroup = isAiGroupRow(row);
                      const rowDepth =
                        typeof viewRow.meta.depth === "number"
                          ? viewRow.meta.depth
                          : 0;
                      const rowHasChildren = viewRow.meta.hasChildren === true;
                      const rowExpanded = viewRow.meta.expanded === true;
                      const isRowDragOver = dragOverRowId === rowId;
                      const isRowDraggingActive = draggingRowId === rowId;
                      return (
                        <tr
                          key={rowId}
                          ref={(node) => {
                            if (node) {
                              rowRefs.current.set(rowId, node);
                            } else {
                              rowRefs.current.delete(rowId);
                            }
                          }}
                          draggable={canReorderRows && !showRowHandle}
                          onDragStart={
                            showRowHandle
                              ? undefined
                              : (e) => handleRowDragStart(e, rowId)
                          }
                          onDragEnd={
                            showRowHandle ? undefined : () => handleRowDragEnd()
                          }
                          onDragOver={(e) => handleRowDragOver(e, rowId)}
                          onDrop={(e) => handleRowDrop(e, rowId)}
                          aria-grabbed={isRowDraggingActive}
                          title={
                            canReorderRows && !showRowHandle
                              ? "Drag to reorder row"
                              : rowReorderable
                                ? treeEnabled
                                  ? "Tree mode disables row reordering"
                                  : "Clear sorting to reorder rows"
                                : undefined
                          }
                          className={`bg-white transition-colors duration-100 hover:bg-white-150 ${
                            handleRowClicked ? "cursor-pointer" : ""
                          } ${
                            canReorderRows && !showRowHandle
                              ? "cursor-grab active:cursor-grabbing"
                              : ""
                          } ${
                            isRowDragOver ? "bg-primary-100" : ""
                          } ${isRowDraggingActive ? "opacity-60" : ""} ${
                            rowIsAiGroup ? "rg-ai-group-row" : ""
                          }`}
                          onClick={() => {
                            if (rowIsAiGroup) return;
                            handleRowClick(row, rowIndex);
                          }}
                        >
                          {showRowHandle && (
                            <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-center">
                              <button
                                type="button"
                                className={`inline-flex items-center justify-center p-0.5 bg-transparent border-0 shadow-none focus:outline-none focus-visible:ring-0 ${
                                  canReorderRows
                                    ? "cursor-grab text-[var(--rg-text-subtle)] hover:text-[var(--rg-text-primary)] active:cursor-grabbing"
                                    : "cursor-not-allowed text-[var(--rg-text-placeholder)]"
                                }`}
                                data-row-drag-handle
                                draggable={canReorderRows}
                                onDragStart={(e) =>
                                  handleRowDragStart(e, rowId)
                                }
                                onDragEnd={handleRowDragEnd}
                                onClick={(e) => e.stopPropagation()}
                                onMouseDown={(e) => e.stopPropagation()}
                                aria-label={
                                  canReorderRows
                                    ? "Reorder row"
                                    : "Clear sorting to reorder rows"
                                }
                                title={
                                  canReorderRows
                                    ? "Drag to reorder row"
                                    : "Clear sorting to reorder rows"
                                }
                              >
                                <GripVertical size={14} />
                              </button>
                            </td>
                          )}
                          {renderColumns.map((col, columnIndex) => {
                            const columnKey = String(col.key);
                            const rawValue = getValue(row, columnKey);
                            let value = rawValue;

                            if (Array.isArray(value)) {
                              value = value
                                .map((item) => item?.name || String(item))
                                .join(", ");
                            }
                            if (
                              value === undefined ||
                              value === null ||
                              value === ""
                            ) {
                              value = "-";
                            }

                            const baseIsEditable =
                              (col.editable ?? editable) === true &&
                              !rowIsAiGroup;
                            const isEditing =
                              editingCell?.rowId === rowId &&
                              editingCell?.column === columnKey;
                            const pluginResult = applyCellPlugins({
                              row,
                              rowId,
                              rowMeta: viewRow.meta,
                              column: col,
                              columnKey,
                              value,
                              rawValue,
                              isEditable: baseIsEditable,
                              isEditing,
                              theme,
                              updateCell,
                              getValue,
                            });
                            const isEditable =
                              baseIsEditable && !pluginResult.blockEdit;
                            const editableClass =
                              isEditable && !isEditing
                                ? " rg-cell-editable"
                                : "";
                            const pluginClass = pluginResult.className
                              ? ` ${pluginResult.className}`
                              : "";

                            return (
                              <td
                                key={columnKey}
                                className={`px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm whitespace-normal sm:whitespace-nowrap break-words overflow-hidden text-ellipsis${editableClass}${pluginClass}${
                                  col.align === "center"
                                    ? " text-center"
                                    : col.align === "right"
                                      ? " text-right"
                                      : " text-left"
                                }`}
                                {...pluginResult.dataAttrs}
                                onMouseEnter={(event) => {
                                  pluginResult.onMouseEnter?.(event);
                                  const ruleMessage =
                                    pluginResult.dataAttrs["data-rule-message"];
                                  if (
                                    typeof ruleMessage !== "string" ||
                                    ruleMessage.trim().length === 0
                                  ) {
                                    return;
                                  }
                                  const ruleAction =
                                    pluginResult.dataAttrs["data-rule"];
                                  showRuleTooltip(
                                    event,
                                    ruleMessage,
                                    resolveRuleTooltipTone(
                                      typeof ruleAction === "string"
                                        ? ruleAction
                                        : undefined,
                                    ),
                                  );
                                }}
                                onMouseLeave={(event) => {
                                  pluginResult.onMouseLeave?.(event);
                                  hideRuleTooltip();
                                }}
                                onClick={pluginResult.onClick}
                                onDoubleClick={(e) => {
                                  pluginResult.onDoubleClick?.(e);
                                  if (e.defaultPrevented) return;
                                  if (!isEditable) return;
                                  e.stopPropagation();
                                  beginCellEdit(rowId, columnKey, rawValue);
                                }}
                              >
                                {isEditing ? (
                                  <input
                                    ref={editInputRef}
                                    className="rg-cell-edit-input"
                                    value={editingValue}
                                    onChange={(e) =>
                                      setEditingValue(e.target.value)
                                    }
                                    onBlur={() =>
                                      commitCellEdit(rowId, columnKey)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        commitCellEdit(rowId, columnKey);
                                      }
                                      if (e.key === "Escape") {
                                        e.preventDefault();
                                        cancelCellEdit();
                                      }
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                ) : (
                                  (() => {
                                    try {
                                      const baseRender = (): React.ReactNode => {
                                        const isWorkflowCell =
                                          workflowApi &&
                                          workflowColumnKey === columnKey;
                                        if (isWorkflowCell) {
                                          const currentState =
                                            workflowApi.getState(row);
                                          const transitions =
                                            workflowApi.getAllowedTransitions(
                                              currentState,
                                            );
                                          const canEditState =
                                            workflowApi.allowTransitions &&
                                            Boolean(currentState) &&
                                            transitions.length > 0;
                                          const tone =
                                            resolveWorkflowTone(currentState);
                                          const label =
                                            formatWorkflowState(currentState);

                                          if (!canEditState) {
                                            return (
                                              <span
                                                className="rg-status"
                                                data-status={tone}
                                              >
                                                {label}
                                              </span>
                                            );
                                          }

                                          return (
                                            <button
                                              type="button"
                                              className="rg-status rg-workflow-pill"
                                              data-status={tone}
                                              onClick={(event) => {
                                                event.stopPropagation();
                                                openWorkflowPopover(
                                                  event,
                                                  rowId,
                                                  columnKey,
                                                  row,
                                                );
                                              }}
                                              onDoubleClick={(event) => {
                                                event.stopPropagation();
                                                openWorkflowPopover(
                                                  event,
                                                  rowId,
                                                  columnKey,
                                                  row,
                                                );
                                              }}
                                              onMouseDown={(event) =>
                                                event.stopPropagation()
                                              }
                                              aria-label="Edit workflow state"
                                            >
                                              <span>{label}</span>
                                              <ChevronDown
                                                size={12}
                                                className="rg-workflow-caret"
                                              />
                                            </button>
                                          );
                                        }

                                        if (col.render) {
                                          return col.render(value, row);
                                        }
                                        if (
                                          typeof value === "string" ||
                                          typeof value === "number" ||
                                          typeof value === "boolean"
                                        ) {
                                          return String(value);
                                        }
                                        const fallbackValue =
                                          value === null || value === undefined
                                          ? "-"
                                          : String(value);

                                        return fallbackValue;
                                      };
                                      const renderCell = (): React.ReactNode => {
                                        const rendered = pluginResult.render(baseRender);
                                        const isTreeColumn = treeEnabled && columnIndex === 0;
                                        if (!isTreeColumn) {
                                          return rendered;
                                        }

                                        return (
                                          <div
                                            className="flex items-center gap-1"
                                            style={{
                                              paddingLeft: `${rowDepth * treeIndentSize}px`,
                                            }}
                                          >
                                            {rowHasChildren ? (
                                              <button
                                                type="button"
                                                aria-label={
                                                  rowExpanded
                                                    ? "Collapse row"
                                                    : "Expand row"
                                                }
                                                className="inline-flex h-5 w-5 items-center justify-center rounded border-0 bg-transparent p-0 text-[var(--rg-text-subtle)] hover:text-[var(--rg-text-primary)]"
                                                onClick={(event) => {
                                                  event.stopPropagation();
                                                  treeApi?.toggleNode(viewRow.id);
                                                }}
                                                onMouseDown={(event) =>
                                                  event.stopPropagation()
                                                }
                                                data-row-no-drag
                                              >
                                                {rowExpanded ? (
                                                  <ChevronDown size={14} />
                                                ) : (
                                                  <ChevronRight size={14} />
                                                )}
                                              </button>
                                            ) : (
                                              <span
                                                className="inline-flex h-5 w-5 flex-shrink-0"
                                                aria-hidden
                                              />
                                            )}
                                            <span className="min-w-0 flex-1">
                                              {rendered}
                                            </span>
                                          </div>
                                        );
                                      };

                                      return renderCell();
                                    } catch (e) {
                                      console.error("Render error:", e);
                                      return value === null || value === undefined
                                        ? "-"
                                        : String(value);
                                    }
                                  })()
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={
                          renderColumns.length + (showRowHandle ? 1 : 0)
                        }
                        className="py-16 text-center"
                      >
                        <div className="flex flex-col items-center gap-3">
                          <SearchX
                            size={40}
                            strokeWidth={1.25}
                            className="text-grey-200"
                          />
                          <div>
                            <p className="text-sm font-medium text-grey-300">
                              {remoteError ? "Unable to load results" : "No results found"}
                            </p>
                            <p className="text-xs text-grey-200 mt-1">
                              {remoteError ??
                                "Try adjusting your search, filters, or AI query"}
                            </p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {pagination && (
            <div className="bg-white border-t border-grey-100 px-3 sm:px-5 py-3 flex flex-col sm:flex-row sm:justify-end items-start sm:items-center gap-3 sm:gap-6">
              <div className="flex items-center gap-2">
                <span className="text-[11px] sm:text-xs text-grey-300 font-medium">
                  Rows per page
                </span>
                <RowsPerPageDropdown
                  value={rowsPerPage}
                  options={remoteRowsPerPageOptions}
                  totalRows={totalRowCount}
                  storageKey={storageKey}
                  onChange={(val) => {
                    isUserAction.current = true;
                    setRowsPerPage(val);
                    setCurrentPage(1);
                  }}
                />
              </div>
              <div className="text-[11px] sm:text-xs text-grey-300 font-medium tabular-nums">
                {totalRowCount > 0
                  ? rowsPerPage === "all"
                    ? `All ${totalRowCount} results`
                    : `${startIndex + 1}–${Math.max(endIndex + 1, 0)} of ${totalRowCount}`
                  : "0 results"}
              </div>
              {rowsPerPage !== "all" && (
                <div className="flex items-center gap-1">
                  <PrimaryButton
                    disabled={currentPageDisplay <= 1}
                    onClick={() => handlePageChange(1)}
                    className="!px-2 !py-1.5"
                    icon={<ChevronsLeft size={15} />}
                    text=""
                  />
                  <PrimaryButton
                    disabled={currentPageDisplay <= 1}
                    onClick={() => handlePageChange((p) => p - 1)}
                    className="!px-2 !py-1.5"
                    icon={<ChevronLeft size={15} />}
                    text=""
                  />
                  <span className="text-[11px] sm:text-xs text-dark-200 font-medium px-2 tabular-nums">
                    {currentPageDisplay} / {pageCount}
                  </span>
                  <PrimaryButton
                    disabled={currentPageDisplay >= pageCount}
                    onClick={() => handlePageChange((p) => p + 1)}
                    className="!px-2 !py-1.5"
                    icon={<ChevronRight size={15} />}
                    text=""
                  />
                  <PrimaryButton
                    disabled={currentPageDisplay >= pageCount}
                    onClick={() => {
                      const maxPage = pageCount || 1;
                      handlePageChange(maxPage);
                    }}
                    className="!px-2 !py-1.5"
                    icon={<ChevronsRight size={15} />}
                    text=""
                  />
                </div>
              )}
            </div>
          )}
        </div>
        {pluginBelow.map((node, index) =>
          node ? (
            <React.Fragment key={`rg-below-${index}`}>{node}</React.Fragment>
          ) : null,
        )}
        {showRecentEdits && (audit?.enabled ?? false) && (
          <div className="mt-4 rounded-xl border border-grey-100 bg-white-200 p-4">
            <div className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
              Recent edits
            </div>
            {recentAuditLogs.length === 0 ? (
              <p className="text-xs text-grey-300 mt-2">
                No edits yet. Double-click an editable cell to record a change.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {recentAuditLogs.map((log, index) => (
                  <div
                    key={`${log.rowId}-${log.column}-${log.timestamp}-${index}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-grey-300"
                  >
                    <span className="text-dark-200">
                      {log.user ?? "unknown"} edited {log.column} on #
                      {log.rowId}
                    </span>
                    <span className="text-grey-200">
                      {String(log.oldValue)} → {String(log.newValue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {/* Filter Popover — rendered via portal; wrapped in .rg-grid to keep scoped styles */}
        {openFilterCol &&
          createPortal(
            <div className={`rg-grid rg-theme-${theme}`}>
              <div
                ref={popoverRef}
                className="absolute z-[9999] bg-white shadow-xl border border-grey-100 rounded-xl p-4"
                style={{
                  top: `${popoverPosition.top}px`,
                  left: `${popoverPosition.left}px`,
                  minWidth: "200px",
                }}
              >
                <div className="mb-3 text-xs font-semibold text-grey-300 uppercase tracking-wider">
                  Filter by{" "}
                  {safeColumns.find((c) => String(c.key) === openFilterCol)
                    ?.label || openFilterCol}
                </div>
                <label className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white-200 cursor-pointer transition-colors mb-1">
                  <input
                    type="checkbox"
                    className="accent-primary-400 cursor-pointer w-3.5 h-3.5"
                    checked={
                      (activeFilters[openFilterCol] || []).length ===
                      getUniqueValues(openFilterCol).length
                    }
                    onChange={() =>
                      handleSelectAll(
                        openFilterCol,
                        getUniqueValues(openFilterCol),
                      )
                    }
                  />
                  <span className="text-sm font-medium text-dark-200">
                    Select all
                  </span>
                </label>
                <div className="h-px bg-grey-100 my-1.5" />
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {getUniqueValues(openFilterCol).map((value) => (
                    <label
                      key={value}
                      className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white-200 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        className="accent-primary-400 cursor-pointer w-3.5 h-3.5"
                        checked={(activeFilters[openFilterCol] || []).includes(
                          value,
                        )}
                        onChange={() => toggleFilterValue(openFilterCol, value)}
                      />
                      <span className="text-sm text-dark-200">{value}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )}
        {ruleTooltip &&
          createPortal(
            <div className={`rg-grid rg-theme-${theme}`}>
              <div
                className={`rg-rule-tooltip rg-rule-tooltip-${ruleTooltip.action}`}
                style={{
                  top: `${ruleTooltip.top}px`,
                  left: `${ruleTooltip.left}px`,
                }}
                role="tooltip"
                aria-live="polite"
              >
                {ruleTooltip.message}
              </div>
            </div>,
            document.body,
          )}
        {workflowPopover &&
          workflowApi &&
          createPortal(
            <div className={`rg-grid rg-theme-${theme}`}>
              <div
                className="rg-workflow-popover"
                style={{
                  top: `${workflowPopover.top}px`,
                  left: `${workflowPopover.left}px`,
                }}
                onMouseDown={(event) => event.stopPropagation()}
              >
                <div className="rg-workflow-popover-header">Workflow</div>
                <div className="rg-workflow-popover-current">
                  <span
                    className="rg-status"
                    data-status={resolveWorkflowTone(workflowPopover.currentState)}
                  >
                    {formatWorkflowState(workflowPopover.currentState)}
                  </span>
                </div>
                <div className="rg-workflow-popover-label">Move to</div>
                <div className="space-y-1">
                  {workflowPopover.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="rg-workflow-option"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (
                          !workflowApi.canTransition(
                            workflowPopover.currentState,
                            option,
                          )
                        ) {
                          return;
                        }
                        workflowApi.transitionRow(workflowPopover.rowId, option);
                        closeWorkflowPopover();
                      }}
                    >
                      <span>{formatWorkflowState(option)}</span>
                      <span
                        className="rg-workflow-dot"
                        data-status={resolveWorkflowTone(option)}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )}
        {pluginOverlays.map((node, index) =>
          node ? (
            <React.Fragment key={`rg-overlay-${index}`}>{node}</React.Fragment>
          ) : null,
        )}
      </div>
    </div>
  );
}

const AdvancedTable = React.forwardRef(AdvancedTableInner) as <
  T extends Record<string, unknown>,
>(
  props: AdvancedTableProps<T> & { ref?: React.Ref<RGGridHandle> },
) => JSX.Element;

export default AdvancedTable;
