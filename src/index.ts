// ─── Primary public API ───────────────────────────────────────────────────────
export { default as RGGrid } from "./components/advancedTable";
export type { AdvancedTableProps as RGGridProps } from "./components/advancedTable";
export type { Column } from "./components/advancedTable";
export type {
  RemoteDataSort,
  RemoteDataRequest,
  RemoteDataResult,
  RemoteDataSource,
} from "./components/advancedTable";

// ─── Standalone components ────────────────────────────────────────────────────
export { DarkLightModeSwitch } from "./components/darkLightModeSwitch";
export type { DarkLightModeSwitchProps } from "./components/darkLightModeSwitch";

// ─── Rules engine ────────────────────────────────────────────────────────────
export { useGridRules } from "./hooks/useGridRules";
export type {
  Rule,
  RuleAction,
  RuleCondition,
  RuleContext,
  RuleMatch,
  CellRuleMeta,
  GridRulesState,
} from "./hooks/useGridRules";

// ─── Audit trail ─────────────────────────────────────────────────────────────
export { useAuditTrail } from "./hooks/useAuditTrail";
export type {
  AuditLog,
  AuditConfig,
  AuditTrailApi,
} from "./hooks/useAuditTrail";

// ─── Workflow states ─────────────────────────────────────────────────────────
export { useWorkflow } from "./hooks/useWorkflow";
export type { WorkflowConfig, WorkflowApi } from "./hooks/useWorkflow";
export type {
  SearchConfig,
  SearchMode,
  StandardSearchMatcher,
  StandardSearchMatcherContext,
  AISearchConfig,
  AISearchModelOption,
  AISearchResult,
  AISearchGroupedSection,
  AISearchGroupedRow,
  AISearchGroupedMetric,
  AISearchGroupedMetricValue,
  AISearchUiHints,
  AIQueryPlan,
  AIQueryPlanIntent,
  AIQueryPlanFilter,
  AIQueryPlanFilterOperator,
  AIQueryPlanMetric,
  AIQueryPlanMetricAggregate,
  AIQueryPlanMetricFormat,
  AIQueryPlanDateBucket,
  AIQueryPlanDateBucketUnit,
  AIQueryPlanSort,
  AISearchRequest,
  AISearchExecutor,
  AISearchPlanValidatorContext,
  AISearchPlanValidationResult,
  AISearchPlanValidator,
  AISearchPlanExecutionContext,
  AISearchPlanExecutor,
  AISearchState,
  AISearchStatus,
  AISearchFeaturePluginApi,
} from "./features/ai/types";

// ─── Plugin system ───────────────────────────────────────────────────────────
export type {
  CoreRow,
  ViewRow,
  GridContext,
  GridApi,
  FeaturePlugin,
  LegacyGridPlugin,
  GridPlugin,
  GridPluginHooks,
  CellRenderContext,
  CellRenderResult,
  DataChangeContext,
} from "./plugins/types";
export type {
  TreeConfig,
  TreeNode,
  TreeMeta,
  TreePluginApi,
  TreeRowMeta,
} from "./features/tree/types";
export { useFeaturePipeline, sortFeaturePlugins } from "./hooks/useFeaturePipeline";
export { FEATURE_PLUGIN_PRIORITY } from "./features/priorities";
export { useTreeModel } from "./features/tree/useTreeModel";
export { useTreeFeaturePlugin } from "./features/tree/useTreeFeaturePlugin";
export { useFilteringFeaturePlugin } from "./features/filtering/useFilteringFeaturePlugin";
export { useSortingFeaturePlugin } from "./features/sorting/useSortingFeaturePlugin";
export { useRowReorderFeaturePlugin } from "./features/reorder/useRowReorderFeaturePlugin";
export { usePaginationFeaturePlugin } from "./features/pagination/usePaginationFeaturePlugin";
export { useAISearchFeaturePlugin } from "./features/ai/useAISearchFeaturePlugin";
export { useAISearchController } from "./features/ai/useAISearchController";
export { validateAIQueryPlan, executeAIQueryPlan } from "./features/ai/plan";
export { useTreePlugin } from "./plugins/treePlugin";
export { useRulesPlugin } from "./plugins/rulesPlugin";
export { useAuditPlugin } from "./plugins/auditPlugin";
export { useWorkflowPlugin } from "./plugins/workflowPlugin";
export { useAISearchPlugin } from "./plugins/aiSearchPlugin";

// ─── Legacy aliases (backward compatible) ────────────────────────────────────
export { default as AdvancedTable } from "./components/advancedTable";
export type {
  AdvancedTableProps,
  RGGridHandle,
} from "./components/advancedTable";
