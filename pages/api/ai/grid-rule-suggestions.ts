import type { NextApiRequest, NextApiResponse } from "next";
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
import type { AIGridError, RuleSuggestionsResponse } from "@/ai/types";

const RULE_SUGGESTION_SYSTEM_PROMPT = `
You are a business rules analyst. You will receive column statistics and a data sample
from a business grid. Your job is to suggest 3–6 useful RGGrid rules the user should apply.

Each rule must map to a real condition observable in the data. Do not suggest generic rules —
base them on the actual distributions and values in the data.

Rule condition format: Use one of these patterns exactly:
  "< N"   ">= N"   "=== 'value'"   "!== 'value'"   "contains 'text'"   "is_empty"

Response schema (strict JSON, no markdown):
{
  "suggestions": [
    {
      "id": "rule_1",
      "title": "Short human label",
      "rationale": "Why this rule is useful for this specific data",
      "rule": {
        "column": "exact_column_name",
        "condition": "< 1000",
        "action": "error|warn|info",
        "message": "Friendly message shown on the row"
      }
    }
  ]
}

Action guidance:
- "error" = critical issues requiring immediate attention (churned, critical health, very low MRR)
- "warn"  = caution — worth reviewing (at-risk, below average, trial accounts)
- "info"  = informational flags (high value accounts, recently joined)
`.trim();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object";

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

function sanitizeRuleSuggestionsResponse(raw: unknown): RuleSuggestionsResponse {
  const fallback: RuleSuggestionsResponse = { suggestions: [] };
  if (!raw || typeof raw !== "object") return fallback;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.suggestions)) return fallback;

  const validActions = new Set(["error", "warn", "info"]);
  const suggestions = record.suggestions
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry, index) => {
      const rule = isRecord(entry.rule) ? entry.rule : undefined;
      if (!rule) return null;
      if (!isNonEmptyString(rule.column)) return null;
      if (!isNonEmptyString(rule.condition)) return null;
      if (!validActions.has(String(rule.action))) return null;

      return {
        id: isNonEmptyString(entry.id) ? entry.id : `rule_${index}`,
        title: isNonEmptyString(entry.title) ? entry.title : "Suggested rule",
        rationale: isNonEmptyString(entry.rationale) ? entry.rationale : "",
        rule: {
          column: rule.column.trim(),
          condition: rule.condition.trim(),
          action: rule.action as "error" | "warn" | "info",
          message: isNonEmptyString(rule.message) ? rule.message : "",
        },
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return { suggestions };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") return res.status(405).end();

  const body = isRecord(req.body) ? req.body : {};
  const columnNames = Array.isArray(body.columnNames)
    ? body.columnNames
        .filter((column): column is string => isNonEmptyString(column))
        .map((column) => column.trim())
    : [];
  const dataSample = body.dataSample;
  const registry = resolveProviderRegistry();
  const provider = (
    isNonEmptyString(body.provider) ? body.provider.trim() : registry.defaultProvider
  ) as AIProvider;
  const requestedModel = isNonEmptyString(body.model) ? body.model.trim() : null;

  if (!columnNames.length || !dataSample) {
    return res.status(400).json({
      code: "NO_COLUMNS",
      message: "columnNames and dataSample are required",
      retryable: false,
    } satisfies AIGridError);
  }

  const providerConfig = findProviderConfig(registry, provider);
  if (!providerConfig) {
    return res.status(400).json({ error: `Unknown provider: ${provider}` });
  }

  const model =
    requestedModel && providerConfig.models.includes(requestedModel)
      ? requestedModel
      : providerConfig.defaultModel;

  const apiKey = process.env[providerConfig.apiKeyEnvVar];
  if (!apiKey) {
    return res.status(500).json({
      code: "MISSING_API_KEY",
      message: `${providerConfig.label} is not configured.`,
      retryable: false,
    } satisfies AIGridError);
  }

  try {
    const userMessage = `Columns: ${columnNames.join(", ")}\n\nData:\n${JSON.stringify(dataSample, null, 2)}`;
    let rawText: string;

    if (providerConfig.kind === "anthropic") {
      rawText = await callClaude(
        RULE_SUGGESTION_SYSTEM_PROMPT,
        userMessage,
        model,
        apiKey,
        providerConfig.endpoint,
      );
    } else {
      rawText = await callOpenAICompat(
        providerConfig.endpoint,
        RULE_SUGGESTION_SYSTEM_PROMPT,
        userMessage,
        model,
        apiKey,
      );
    }

    const cleaned = stripMarkdownFences(rawText);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return res.status(422).json({
        code: "PARSE_FAILED",
        message: "The AI returned an unreadable response. Try again.",
        retryable: true,
      } satisfies AIGridError);
    }

    return res.status(200).json(sanitizeRuleSuggestionsResponse(parsed));
  } catch (error) {
    return res.status(500).json(mapProviderError(error));
  }
}
