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

// ─── AI-native analytics layer ───────────────────────────────────────────────
export { default as AnalyticsRGGrid } from "./components/RGGrid";
export type {
  RGGridProps as AnalyticsRGGridProps,
  RGGridApi,
  RGGridAIConfig,
} from "./components/RGGrid";
export { default as AiQueryInput } from "./components/AiQueryInput";
export type {
  AiQueryInputProps,
  QueryMode,
  PromptScope,
  QueryHistoryEntry,
} from "./components/AiQueryInput";
export { default as AiSuggestions } from "./components/AiSuggestions";
export type { AiSuggestionsProps } from "./components/AiSuggestions";
export { default as InsightsPanel } from "./components/InsightsPanel";
export type { InsightsPanelProps } from "./components/InsightsPanel";

export { createCoreEngine, CoreEngine } from "./grid/coreEngine";
export type {
  CoreEngineOptions,
  GridEngineSnapshot,
  GridEnginePlugin,
} from "./grid/coreEngine";
export type { GridCommand, GridCommandBatch } from "./grid/gridCommands";
export { executeCommands } from "./grid/commandExecutor";
export type { CommandExecutionResult } from "./grid/commandExecutor";
export {
  buildDatasetSchema,
  inferColumnType,
  resolveSchemaColumn,
  toGridColumns,
} from "./grid/columnManager";
export type {
  GridSchemaColumn as EngineGridSchemaColumn,
  GridColumnType,
  GridColumnDefinition,
} from "./grid/columnManager";
export { createGridInstance } from "./grid/pluginSystem";
export type {
  BeforeExecuteHook,
  AfterExecuteHook,
  GridInstance,
  GridPlugin as AnalyticsGridPlugin,
} from "./grid/pluginSystem";

export {
  createDefaultProviderManager,
  createHttpProvider,
  ProviderManager,
} from "./ai/providerManager";
export {
  isContinuationPrompt,
  resolveContinuationFromScope,
} from "./ai/queryScope";
export type {
  AIProviderName,
  AIProvider as AnalyticsAIProvider,
  AIQueryRequest,
  ConversationMessage,
} from "./ai/providerManager";
export type { QueryScopeValue } from "./ai/queryScope";
export { createOpenAIProvider } from "./ai/openaiProvider";
export { createGroqProvider } from "./ai/groqProvider";
export { createGeminiProvider } from "./ai/geminiProvider";
export { createHuggingFaceProvider } from "./ai/huggingfaceProvider";
export { buildAIQueryRequest, buildQuerySystemPrompt } from "./ai/promptBuilder";
export {
  generateQuerySuggestions,
  generateDeterministicSuggestions,
} from "./ai/suggestionsEngine";
export type { SuggestionsEngineOptions } from "./ai/suggestionsEngine";
export {
  translateAIResponse,
  toGridCommands,
} from "./ai/queryTranslator";
export type { TranslatedAIQuery, ChartIntent } from "./ai/queryTranslator";
export { validateAIResponse } from "./ai/responseValidator";
export type {
  ValidatedAIResponse,
  SupportedChartType,
} from "./ai/responseValidator";

export { createAIQueryPlugin, aiQueryPlugin } from "./plugins/aiQueryPlugin";
export type {
  AIQueryPlugin,
  AIQueryGridPluginOptions,
  AIQueryPluginOptions,
  AIQueryPluginResult,
  QueryScope,
  QueryHistoryItem as AIQueryHistoryItem,
} from "./plugins/aiQueryPlugin";
export {
  buildNLQValueHints,
  createNLQPlugin,
  parseNLQPrompt,
  nlqPlugin,
} from "./plugins/nlqPlugin";
export type {
  BuildNLQValueHintsOptions,
  NLQParseContext,
  NLQParseResult,
  NLQPlugin,
  NLQValueHint,
} from "./plugins/nlqPlugin";
export { createInsightsPlugin, insightsPlugin } from "./plugins/insightsPlugin";
export type { InsightsPlugin, InsightsPluginOptions } from "./plugins/insightsPlugin";
export { createChartPlugin, chartPlugin } from "./plugins/chartPlugin";
export type { ChartPlugin, ChartPluginOptions } from "./plugins/chartPlugin";
export { ruleEnginePlugin } from "./plugins/ruleEnginePlugin";
export type { RuleEnginePluginApi } from "./plugins/ruleEnginePlugin";

export { generateChartConfig, generateChartFromCommands } from "./charts/chartGenerator";
export type {
  ChartConfig,
  ChartType,
  ChartGenerationInput,
} from "./charts/chartGenerator";
export { ChartRenderer } from "./charts/chartRenderer";
export type { ChartRendererProps } from "./charts/chartRenderer";

export { generateInsights, generateInsightsWithAI } from "./insights/insightEngine";
export type { GenerateInsightsWithAIOptions, InsightReport } from "./insights/insightEngine";
export { detectAnomalies } from "./insights/anomalyDetector";
export type { Anomaly, AnomalyType } from "./insights/anomalyDetector";
export {
  explainDataset,
  explainDatasetWithAI,
  computeDatasetSummary,
} from "./insights/explainDataset";
export type {
  DatasetExplanation,
  ColumnExplanation,
  DatasetSummary,
  DatasetColumnProfile,
  CandidateBreakdown,
  BreakdownRow,
  DatasetKeyMetric,
  DatasetHighlight,
  ExplainDatasetOptions,
} from "./insights/explainDataset";

// ─── Legacy aliases (backward compatible) ────────────────────────────────────
export { default as AdvancedTable } from "./components/advancedTable";
export type {
  AdvancedTableProps,
  RGGridHandle,
} from "./components/advancedTable";
