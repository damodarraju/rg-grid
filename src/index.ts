// ─── Primary public API ───────────────────────────────────────────────────────
export { default as RGGrid } from "./components/advancedTable";
export type { AdvancedTableProps as RGGridProps } from "./components/advancedTable";
export type { Column } from "./components/advancedTable";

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
export { aiPromptPlugin } from "./plugins/aiPromptPlugin";
export type { AIPromptPluginApi, AIPromptPluginOptions } from "./plugins/aiPromptPlugin";
export { openAIProvider } from "./plugins/aiProvider";
export {
  groqProvider,
  geminiProvider,
  huggingFaceProvider,
  resolveAIProviderFromEnv,
  createAIProviderFromEnv,
} from "./plugins/aiProvider";
export type {
  SupportedAIProvider,
  OpenAIProviderOptions,
  GroqProviderOptions,
  GeminiProviderOptions,
  HuggingFaceProviderOptions,
  CreateAIProviderFromEnvOptions,
} from "./plugins/aiProvider";
export { AIPromptBar } from "./components/AIPromptBar";
export {
  parsePrompt,
  validatePromptResult,
  buildFeedbackFromActions,
} from "./parser/promptParser";
export { DEFAULT_PROMPT_RULES, createPromptRuleContext } from "./parser/rules";
export type {
  PromptRule,
  PromptRuleAccumulator,
  PromptRuleContext,
} from "./parser/rules";
export type {
  GridFilterOperator,
  AIFilterAction,
  AISortAction,
  AIGroupAction,
  AILimitAction,
  AIAggregateAction,
  GridAction,
  PromptResult,
  AIResponse,
  GridSchemaColumnType,
  GridSchemaColumn,
  GridSchema,
  Rule as NLQRule,
  AIProvider,
  PromptInterpreter,
} from "./types/nlq";
export type { AIProviderRequest } from "./types/ai";

// ─── Legacy aliases (backward compatible) ────────────────────────────────────
export { default as AdvancedTable } from "./components/advancedTable";
export type {
  AdvancedTableProps,
  RGGridHandle,
} from "./components/advancedTable";
