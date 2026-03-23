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
import type { AIGridError, DataInsight, InsightsResponse } from "@/ai/types";

const INSIGHTS_SYSTEM_PROMPT = `
You are a data analyst assistant. You will receive a statistical summary and a sample of
rows from a business data grid. Your job is to return a JSON insights report.

Focus on:
- Distributions and concentrations (e.g. "60% of MRR comes from 8% of accounts")
- Anomalies and outliers (values far from median, unexpected nulls)
- Correlations worth noting (e.g. "critical health accounts have NPS < -20")
- Actionable recommendations (e.g. "consider reviewing accounts with seats > 100 and mrr < 1000")
- Data quality issues (nulls, blanks, suspicious values)

Response schema (strict JSON, no markdown):
{
  "summary": "2-3 sentence overall description",
  "insights": [
    {
      "type": "trend|anomaly|distribution|comparison|recommendation",
      "title": "Short headline",
      "detail": "1-3 sentences of elaboration",
      "severity": "info|warn|critical",
      "affectedColumn": "column_name_or_null",
      "affectedCount": 0
    }
  ],
  "dataQualityNotes": ["string"]
}

Return 4–8 insights. Be specific — use actual numbers from the stats. No generic observations.
`.trim();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object";

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

function buildInsightsUserMessage(
  columnNames: string[],
  dataSample: unknown,
): string {
  return `Columns: ${columnNames.join(", ")}\n\nData:\n${JSON.stringify(
    dataSample,
    null,
    2,
  )}`;
}

function sanitizeInsightsResponse(raw: unknown): InsightsResponse {
  const fallback: InsightsResponse = {
    summary: "Could not generate insights for this dataset.",
    insights: [],
    dataQualityNotes: [],
  };

  if (!raw || typeof raw !== "object") return fallback;
  const record = raw as Record<string, unknown>;

  const summary =
    typeof record.summary === "string" ? record.summary : fallback.summary;

  const dataQualityNotes = Array.isArray(record.dataQualityNotes)
    ? record.dataQualityNotes.filter(
        (note): note is string => typeof note === "string",
      )
    : [];

  const validTypes: DataInsight["type"][] = [
    "trend",
    "anomaly",
    "distribution",
    "comparison",
    "recommendation",
  ];
  const validSeverities: DataInsight["severity"][] = [
    "info",
    "warn",
    "critical",
  ];

  const insights = Array.isArray(record.insights)
    ? record.insights
        .filter((insight): insight is Record<string, unknown> => isRecord(insight))
        .map((insight) => ({
          type: validTypes.includes(insight.type as DataInsight["type"])
            ? (insight.type as DataInsight["type"])
            : "trend",
          title: typeof insight.title === "string" ? insight.title : "Insight",
          detail: typeof insight.detail === "string" ? insight.detail : "",
          severity: validSeverities.includes(
            insight.severity as DataInsight["severity"],
          )
            ? (insight.severity as DataInsight["severity"])
            : "info",
          affectedColumn:
            typeof insight.affectedColumn === "string"
              ? insight.affectedColumn
              : undefined,
          affectedCount:
            typeof insight.affectedCount === "number"
              ? insight.affectedCount
              : undefined,
        }))
    : [];

  return {
    summary,
    insights,
    dataQualityNotes,
  };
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
    const error: AIGridError = {
      code: "MISSING_API_KEY",
      message: `${providerConfig.label} is not configured. Set ${providerConfig.apiKeyEnvVar} in your environment.`,
      retryable: false,
    };
    return res.status(500).json(error);
  }

  try {
    const userMessage = buildInsightsUserMessage(columnNames, dataSample);
    let rawText: string;

    if (providerConfig.kind === "anthropic") {
      rawText = await callClaude(
        INSIGHTS_SYSTEM_PROMPT,
        userMessage,
        model,
        apiKey,
        providerConfig.endpoint,
      );
    } else {
      rawText = await callOpenAICompat(
        providerConfig.endpoint,
        INSIGHTS_SYSTEM_PROMPT,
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
        message: "The AI returned an unreadable response. Please try again.",
        retryable: true,
      } satisfies AIGridError);
    }

    return res.status(200).json(sanitizeInsightsResponse(parsed));
  } catch (error) {
    return res.status(500).json(mapProviderError(error));
  }
}
