import type { NextApiRequest, NextApiResponse } from "next";
import { RGGRID_MANIFEST } from "@/ai/manifest";
import {
  callClaude,
  callOpenAICompat,
  mapProviderError,
  stripMarkdownFences,
} from "@/ai/providerHelpers";
import {
  findProviderConfig,
  resolveProviderRegistry,
  type AIProvider,
} from "@/ai/providers";
import type {
  AIGridError,
  ClearTarget,
  GridIntent,
  IntentColumnOrder,
  IntentFilter,
  IntentRule,
  IntentSort,
  IntentTree,
  IntentWorkflow,
  RuleAction,
} from "@/ai/types";

const FALLBACK_INTENT_TEXT = "Could not confidently map the command to grid actions";

const CLEAR_TARGETS = new Set<ClearTarget>([
  "tree",
  "rules",
  "sort",
  "filter",
  "workflow",
  "columnOrder",
  "all",
]);
const RULE_ACTIONS = new Set<RuleAction>(["warn", "error", "info"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object";

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const clamp01 = (value: number): number => {
  if (Number.isNaN(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
};

const parseDirection = (value: unknown): IntentSort["direction"] | null => {
  if (value === "asc" || value === "desc") return value;
  return null;
};

const parseRuleAction = (value: unknown): RuleAction | null => {
  if (typeof value !== "string") return null;
  if (RULE_ACTIONS.has(value as RuleAction)) return value as RuleAction;
  return null;
};

const parseTree = (
  value: unknown,
  allowedColumns: Set<string>,
): IntentTree | undefined => {
  if (!isRecord(value)) return undefined;

  const mode = value.mode === "nested" ? "nested" : value.mode === "flat" ? "flat" : null;
  if (!mode) return undefined;

  const defaultExpanded = Boolean(value.defaultExpanded);
  const indentSize =
    typeof value.indentSize === "number" && Number.isFinite(value.indentSize)
      ? value.indentSize
      : 16;

  if (mode === "flat") {
    const groupByField = isNonEmptyString(value.groupByField)
      ? value.groupByField.trim()
      : "";
    if (!allowedColumns.has(groupByField)) return undefined;
    return {
      mode,
      groupByField,
      defaultExpanded,
      indentSize,
    };
  }

  const childrenKey = isNonEmptyString(value.childrenKey)
    ? value.childrenKey.trim()
    : "";
  if (!childrenKey) return undefined;
  return {
    mode,
    childrenKey,
    defaultExpanded,
    indentSize,
  };
};

const parseRules = (
  value: unknown,
  allowedColumns: Set<string>,
): IntentRule[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const rules: IntentRule[] = [];
  value.forEach((item) => {
    if (!isRecord(item)) return;
    if (!isNonEmptyString(item.column)) return;
    const column = item.column.trim();
    if (!allowedColumns.has(column)) return;

    if (!isNonEmptyString(item.condition)) return;
    if (!isNonEmptyString(item.message)) return;
    const action = parseRuleAction(item.action);
    if (!action) return;

    rules.push({
      column,
      condition: item.condition.trim(),
      action,
      message: item.message.trim(),
    });
  });

  return rules.length ? rules : undefined;
};

const parseSort = (
  value: unknown,
  allowedColumns: Set<string>,
): IntentSort | undefined => {
  if (!isRecord(value) || !isNonEmptyString(value.key)) return undefined;
  const key = value.key.trim();
  if (!allowedColumns.has(key)) return undefined;
  const direction = parseDirection(value.direction);
  if (!direction) return undefined;
  return { key, direction };
};

const parseFilter = (
  value: unknown,
  allowedColumns: Set<string>,
): IntentFilter | undefined => {
  if (!isRecord(value) || !isNonEmptyString(value.column)) return undefined;
  const column = value.column.trim();
  if (!allowedColumns.has(column)) return undefined;

  const rawValue = value.value;
  if (
    typeof rawValue !== "string" &&
    typeof rawValue !== "number" &&
    typeof rawValue !== "boolean"
  ) {
    return undefined;
  }

  return {
    column,
    value: String(rawValue),
  };
};

const parseWorkflow = (
  value: unknown,
  allowedColumns: Set<string>,
): IntentWorkflow | undefined => {
  if (!isRecord(value) || !isNonEmptyString(value.column)) return undefined;
  const column = value.column.trim();
  if (!allowedColumns.has(column)) return undefined;

  if (!Array.isArray(value.states)) return undefined;
  const states = value.states
    .filter((state): state is string => isNonEmptyString(state))
    .map((state) => state.trim());
  if (states.length === 0) return undefined;

  if (!isRecord(value.transitions)) return undefined;
  const transitions: Record<string, string[]> = {};
  Object.entries(value.transitions).forEach(([state, targetStates]) => {
    if (!Array.isArray(targetStates)) return;
    const cleanTargets = targetStates
      .filter((target): target is string => isNonEmptyString(target))
      .map((target) => target.trim());
    transitions[state] = cleanTargets;
  });

  return {
    column,
    states,
    transitions,
  };
};

const parseColumnOrder = (
  value: unknown,
  allowedColumns: Set<string>,
): IntentColumnOrder | undefined => {
  if (!isRecord(value)) return undefined;
  if (!Array.isArray(value.orderedKeys)) return undefined;

  const orderedKeys = value.orderedKeys
    .filter((key): key is string => isNonEmptyString(key))
    .map((key) => key.trim())
    .filter((key) => allowedColumns.has(key));

  if (orderedKeys.length === 0) return undefined;
  return { orderedKeys };
};

const parseClearTargets = (value: unknown): ClearTarget[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const targets = value.filter(
    (item): item is ClearTarget =>
      typeof item === "string" && CLEAR_TARGETS.has(item as ClearTarget),
  );
  return targets.length ? targets : undefined;
};

const sanitizeIntent = (
  rawIntent: unknown,
  allowedColumns: Set<string>,
): GridIntent => {
  const fallback: GridIntent = {
    intent: FALLBACK_INTENT_TEXT,
    confidence: 0.3,
  };

  if (!isRecord(rawIntent)) return fallback;

  const intentText = isNonEmptyString(rawIntent.intent)
    ? rawIntent.intent.trim()
    : FALLBACK_INTENT_TEXT;
  const confidence =
    typeof rawIntent.confidence === "number"
      ? clamp01(rawIntent.confidence)
      : 0.3;

  const intent: GridIntent = {
    intent: intentText,
    confidence,
  };

  const tree = parseTree(rawIntent.tree, allowedColumns);
  if (tree) intent.tree = tree;

  const rules = parseRules(rawIntent.rules, allowedColumns);
  if (rules) intent.rules = rules;

  const sort = parseSort(rawIntent.sort, allowedColumns);
  if (sort) intent.sort = sort;

  const filter = parseFilter(rawIntent.filter, allowedColumns);
  if (filter) intent.filter = filter;

  const workflow = parseWorkflow(rawIntent.workflow, allowedColumns);
  if (workflow) intent.workflow = workflow;

  const columnOrder = parseColumnOrder(rawIntent.columnOrder, allowedColumns);
  if (columnOrder) intent.columnOrder = columnOrder;

  const clear = parseClearTargets(rawIntent.clear);
  if (clear) intent.clear = clear;

  return intent;
};

const buildSystemPrompt = (columnNames: string[]): string =>
  `${RGGRID_MANIFEST}\n\n## Available columns in the current grid\n${columnNames.map((c) => `- ${c}`).join("\n")}\n\nRemember: respond ONLY with valid JSON. No markdown, no explanation.`;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = isRecord(req.body) ? req.body : {};
  const prompt = isNonEmptyString(body.prompt) ? body.prompt.trim() : "";
  const columnNames = Array.isArray(body.columnNames)
    ? body.columnNames
        .filter((column): column is string => isNonEmptyString(column))
        .map((column) => column.trim())
    : [];
  const registry = resolveProviderRegistry();
  const provider = (
    isNonEmptyString(body.provider) ? body.provider.trim() : registry.defaultProvider
  ) as AIProvider;

  if (!prompt || columnNames.length === 0) {
    const error: AIGridError = {
      code: "NO_COLUMNS",
      message: "No column names were provided.",
      retryable: false,
    };
    return res.status(400).json(error);
  }

  const providerConfig = findProviderConfig(registry, provider);
  if (!providerConfig) {
    return res.status(400).json({ error: `Unknown provider: ${provider}` });
  }

  const requestedModel = isNonEmptyString(body.model) ? body.model.trim() : null;
  const model =
    requestedModel && providerConfig.models.includes(requestedModel)
      ? requestedModel
      : providerConfig.defaultModel;

  const apiKey = process.env[providerConfig.apiKeyEnvVar];
  if (!apiKey) {
    const error: AIGridError = {
      code: "MISSING_API_KEY",
      message: `${providerConfig.label} is not configured. Set ${providerConfig.apiKeyEnvVar} in your environment.`,
      retryable: false,
    };
    return res.status(500).json(error);
  }

  try {
    const systemPrompt = buildSystemPrompt(columnNames);
    const rawText =
      providerConfig.kind === "anthropic"
        ? await callClaude(
            systemPrompt,
            prompt,
            model,
            apiKey,
            providerConfig.endpoint,
          )
        : await callOpenAICompat(
            providerConfig.endpoint,
            systemPrompt,
            prompt,
            model,
            apiKey,
          );

    const cleaned = stripMarkdownFences(rawText);

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      return res.status(422).json({
        code: "PARSE_FAILED",
        message: "The AI returned an unreadable response. Please try again.",
        retryable: true,
      } satisfies AIGridError);
    }

    const intent = sanitizeIntent(parsedJson, new Set(columnNames));
    return res.status(200).json(intent);
  } catch (error) {
    return res.status(500).json(mapProviderError(error));
  }
}
