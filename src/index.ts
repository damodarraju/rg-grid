// ─── Primary public API ───────────────────────────────────────────────────────
export { default as RGGrid } from "./components/advancedTable";
export type { AdvancedTableProps as RGGridProps } from "./components/advancedTable";
export type { Column } from "./components/advancedTable";

// ─── Optional AI command layer (component-based) ────────────────────────────
export { AIEnhancedGrid } from "./components/AIEnhancedGrid";
export type {
  AIEnhancedGridProps,
  AIEnhancedGridUIOptions,
} from "./components/AIEnhancedGrid";
export { AIGridExperience } from "./components/AIGridExperience";
export type {
  AIGridExperienceHeader,
  AIGridExperienceProps,
} from "./components/AIGridExperience";
export { AICommandBar } from "./components/AICommandBar";
export type { AICommandBarProps } from "./components/AICommandBar";
export { AIProviderSelector } from "./components/AIProviderSelector";
export type { AIProviderSelectorProps } from "./components/AIProviderSelector";
export type {
  AIPromptEntry,
  AIPromptGroup,
  AIStatCard,
} from "./ai/experiencePresets";
export {
  buildAIGridPromptGroups,
  buildAIGridStats,
} from "./ai/experiencePresets";
export type { AIClientEndpoints } from "./ai/client";
export type { AIProvider, ProviderConfig } from "./ai/providers";
export {
  findProviderConfig,
  resolveProviderRegistry,
  toPublicProviderRegistry,
} from "./ai/providers";
export { RGGRID_MANIFEST } from "./ai/manifest";
export {
  callClaude,
  callOpenAICompat,
  mapProviderError,
  stripMarkdownFences,
} from "./ai/providerHelpers";
export type {
  AIGridError,
  AIErrorCode,
  DataInsight,
  GridIntent,
  InsightsResponse,
  RuleSuggestion,
  RuleSuggestionsResponse,
} from "./ai/types";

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
export { useTreePlugin } from "./plugins/treePlugin";
export { useRulesPlugin } from "./plugins/rulesPlugin";
export { useAuditPlugin } from "./plugins/auditPlugin";
export { useWorkflowPlugin } from "./plugins/workflowPlugin";

// ─── Legacy aliases (backward compatible) ────────────────────────────────────
export { default as AdvancedTable } from "./components/advancedTable";
export type {
  AdvancedTableProps,
  RGGridHandle,
} from "./components/advancedTable";
