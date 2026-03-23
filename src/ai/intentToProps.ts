import type {
  TreeConfig,
} from "../features/tree/types";
import type { Rule } from "../hooks/useGridRules";
import type { WorkflowConfig } from "../hooks/useWorkflow";
import type { AdvancedTableProps as RGGridProps } from "../components/advancedTable";
import type {
  GridIntent,
  IntentFilter,
  IntentRule,
  IntentSort,
} from "./types";

type AnyRow = Record<string, unknown>;

export const AI_GROUP_BY_FIELD_KEY = "__aiGroupByField";
export const AI_SORT_KEY = "__aiSort";
export const AI_FILTER_KEY = "__aiFilter";
export const AI_COLUMN_ORDER_KEY = "__aiColumnOrder";

export type AIIntentMarkers = {
  [AI_GROUP_BY_FIELD_KEY]?: string | null;
  [AI_SORT_KEY]?: IntentSort | null;
  [AI_FILTER_KEY]?: IntentFilter | null;
  [AI_COLUMN_ORDER_KEY]?: string[] | null;
};

const parsePrimitive = (value: string): string | number | boolean | null => {
  const normalized = value.trim();
  if (/^(true|false)$/i.test(normalized)) {
    return normalized.toLowerCase() === "true";
  }
  if (/^null$/i.test(normalized)) return null;
  const numberValue = Number(normalized);
  if (!Number.isNaN(numberValue) && normalized !== "") return numberValue;
  return normalized.replace(/^['"]|['"]$/g, "");
};

/**
 * Converts an IntentRule condition string into an RGGrid rule predicate.
 * Supports: "< N", "<= N", "> N", ">= N", "=== x", "!== x", "contains 'x'", "is_empty"
 */
function parseCondition(conditionStr: string): (value: unknown) => boolean {
  const s = conditionStr.trim();

  const lteMatch = s.match(/^<=\s*([\d.]+)$/);
  if (lteMatch) return (value) => Number(value) <= Number(lteMatch[1]);

  const gteMatch = s.match(/^>=\s*([\d.]+)$/);
  if (gteMatch) return (value) => Number(value) >= Number(gteMatch[1]);

  const ltMatch = s.match(/^<\s*([\d.]+)$/);
  if (ltMatch) return (value) => Number(value) < Number(ltMatch[1]);

  const gtMatch = s.match(/^>\s*([\d.]+)$/);
  if (gtMatch) return (value) => Number(value) > Number(gtMatch[1]);

  const eqMatch = s.match(/^(?:===?|==)\s*(.+)$/);
  if (eqMatch) {
    const expected = parsePrimitive(eqMatch[1]);
    return (value) => value === expected || String(value) === String(expected);
  }

  const neqMatch = s.match(/^(?:!==?|!=)\s*(.+)$/);
  if (neqMatch) {
    const expected = parsePrimitive(neqMatch[1]);
    return (value) => !(value === expected || String(value) === String(expected));
  }

  const containsMatch = s.match(/^contains\s+['"]?(.+?)['"]?$/i);
  if (containsMatch) {
    const needle = containsMatch[1].toLowerCase();
    return (value) => String(value).toLowerCase().includes(needle);
  }

  if (s === "is_empty") {
    return (value) => value === null || value === undefined || value === "";
  }

  console.warn(`[AI Grid] Could not parse condition "${conditionStr}"`);
  return () => false;
}

function intentRuleToRGRule(intentRule: IntentRule): Rule<AnyRow> {
  const condition = parseCondition(intentRule.condition);
  return {
    column: intentRule.column,
    condition: (value, row) => {
      if ((row as AnyRow).__isGroupHeader) return false;
      return condition(value);
    },
    action: intentRule.action,
    message: intentRule.message,
  };
}

export function intentToProps(
  intent: GridIntent,
  currentProps: Partial<RGGridProps<AnyRow>> & AIIntentMarkers,
): Partial<RGGridProps<AnyRow>> & AIIntentMarkers {
  const next: Partial<RGGridProps<AnyRow>> & AIIntentMarkers = {
    ...currentProps,
  };

  if (intent.clear?.length) {
    if (intent.clear.includes("all")) {
      delete next.tree;
      next.rules = [];
      delete next.workflow;
      next[AI_GROUP_BY_FIELD_KEY] = null;
      next[AI_SORT_KEY] = null;
      next[AI_FILTER_KEY] = null;
      next[AI_COLUMN_ORDER_KEY] = null;
    } else {
      if (intent.clear.includes("tree")) {
        delete next.tree;
        next[AI_GROUP_BY_FIELD_KEY] = null;
      }
      if (intent.clear.includes("rules")) {
        next.rules = [];
      }
      if (intent.clear.includes("workflow")) {
        delete next.workflow;
      }
      if (intent.clear.includes("sort")) {
        next[AI_SORT_KEY] = null;
      }
      if (intent.clear.includes("filter")) {
        next[AI_FILTER_KEY] = null;
      }
      if (intent.clear.includes("columnOrder")) {
        next[AI_COLUMN_ORDER_KEY] = null;
      }
    }
  }

  if (intent.tree) {
    const treeIntent = intent.tree;
    if (treeIntent.mode === "flat" && treeIntent.groupByField) {
      next[AI_GROUP_BY_FIELD_KEY] = treeIntent.groupByField;
      next.tree = {
        getId: (row: AnyRow) => row.__id as string | number,
        getParentId: (row: AnyRow) =>
          row.__parentId as string | number | undefined,
        defaultExpanded: treeIntent.defaultExpanded,
        indentSize: treeIntent.indentSize ?? 16,
      } as TreeConfig<AnyRow>;
    } else if (treeIntent.mode === "nested" && treeIntent.childrenKey) {
      next[AI_GROUP_BY_FIELD_KEY] = null;
      next.tree = {
        childrenKey: treeIntent.childrenKey,
        getId: (row: AnyRow) => row.id as string | number,
        defaultExpanded: treeIntent.defaultExpanded,
        indentSize: treeIntent.indentSize ?? 16,
      } as TreeConfig<AnyRow>;
    }
  }

  if (Array.isArray(intent.rules)) {
    next.rules = intent.rules.map(intentRuleToRGRule);
  }

  if (intent.workflow) {
    next.workflow = intent.workflow as WorkflowConfig<AnyRow>;
  }

  if (intent.sort) {
    next[AI_SORT_KEY] = intent.sort;
  }

  if (intent.filter) {
    next[AI_FILTER_KEY] = intent.filter;
  }

  if (intent.columnOrder?.orderedKeys?.length) {
    next[AI_COLUMN_ORDER_KEY] = intent.columnOrder.orderedKeys;
  }

  return next;
}
