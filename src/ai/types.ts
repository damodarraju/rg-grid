export type SortDirection = "asc" | "desc";
export type RuleAction = "warn" | "error" | "info";
export type ClearTarget =
  | "tree"
  | "rules"
  | "sort"
  | "filter"
  | "workflow"
  | "columnOrder"
  | "all";

export interface IntentTree {
  mode: "flat" | "nested";
  groupByField?: string;
  childrenKey?: string;
  defaultExpanded: boolean;
  indentSize?: number;
}

export interface IntentRule {
  column: string;
  condition: string;
  action: RuleAction;
  message: string;
}

export interface IntentSort {
  key: string;
  direction: SortDirection;
}

export interface IntentFilter {
  column: string;
  value: string;
}

export interface IntentWorkflow {
  column: string;
  states: string[];
  transitions: Record<string, string[]>;
}

export interface IntentColumnOrder {
  orderedKeys: string[];
}

export interface GridIntent {
  intent: string;
  confidence: number;
  tree?: IntentTree;
  rules?: IntentRule[];
  sort?: IntentSort;
  filter?: IntentFilter;
  workflow?: IntentWorkflow;
  columnOrder?: IntentColumnOrder;
  clear?: ClearTarget[];
}

export type IntentType =
  | "transform"
  | "explain"
  | "insights"
  | "rule-suggestions";

export interface DataInsight {
  type: "trend" | "anomaly" | "distribution" | "comparison" | "recommendation";
  title: string;
  detail: string;
  severity: "info" | "warn" | "critical";
  affectedColumn?: string;
  affectedCount?: number;
}

export interface InsightsResponse {
  summary: string;
  insights: DataInsight[];
  dataQualityNotes: string[];
}

export interface RuleSuggestion {
  id: string;
  title: string;
  rationale: string;
  rule: IntentRule;
}

export interface RuleSuggestionsResponse {
  suggestions: RuleSuggestion[];
}

export type AIErrorCode =
  | "MISSING_API_KEY"
  | "PROVIDER_UNAVAILABLE"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "PARSE_FAILED"
  | "LOW_CONFIDENCE"
  | "NO_COLUMNS"
  | "INVALID_COLUMN"
  | "NETWORK_ERROR"
  | "UNKNOWN";

export interface AIGridError {
  code: AIErrorCode;
  message: string;
  retryable: boolean;
  providerMessage?: string;
}

export type PromptContextMode = "additive" | "fresh";

export interface HistoryEntry {
  intentProps: Record<string, unknown>;
  groupByField: string | null;
  sort: IntentSort | null;
  filter: IntentFilter | null;
  columnOrder: string[] | null;
  label: string;
  timestamp: number;
}
