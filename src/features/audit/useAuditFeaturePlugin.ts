import { useMemo } from "react";
import { FEATURE_PLUGIN_PRIORITY } from "../priorities";
import {
  useAuditTrail,
  type AuditConfig,
  type AuditLog,
} from "../../hooks/useAuditTrail";
import type { CoreRow, FeaturePlugin, ViewRow } from "../../plugins/types";

type AuditFeaturePluginOptions = {
  audit?: AuditConfig;
  onAuditLog?: (log: AuditLog) => void;
  onAuditLogsChange?: (logs: AuditLog[]) => void;
};

export type AuditPluginApi = {
  getAuditLogs: () => AuditLog[];
  clearAuditLogs: () => void;
  auditLogs: AuditLog[];
  getRecentLogs: (limit?: number) => AuditLog[];
};

const getCellKey = (rowId: string | number, columnKey: string) =>
  `${rowId}::${columnKey}`;

export const useAuditFeaturePlugin = <T,>({
  audit,
  onAuditLog,
  onAuditLogsChange,
}: AuditFeaturePluginOptions): FeaturePlugin<T> => {
  const auditEnabled = audit?.enabled ?? false;
  const auditConfig = useMemo(
    () => ({
      enabled: auditEnabled,
      getUser: audit?.getUser,
      onAuditLog,
      onAuditLogsChange,
    }),
    [audit?.getUser, auditEnabled, onAuditLog, onAuditLogsChange],
  );

  const { recordChange, getAuditLogs, clearAuditLogs, isCellEdited, auditLogs } =
    useAuditTrail(auditConfig);

  const rowEditedCount = useMemo(() => {
    const counts = new Map<string, number>();
    auditLogs.forEach((log) => {
      const rowKey = String(log.rowId);
      counts.set(rowKey, (counts.get(rowKey) ?? 0) + 1);
    });
    return counts;
  }, [auditLogs]);

  return useMemo<FeaturePlugin<T>>(
    () => ({
      name: "audit",
      priority: FEATURE_PLUGIN_PRIORITY.audit,
      finalizeRows: (rows: CoreRow<T>[]): ViewRow<T>[] =>
        rows.map((row) => ({
          id: row.id,
          original: row.original,
          visible: true,
          meta: {
            ...row.meta,
            editedCount: rowEditedCount.get(String(row.id)) ?? 0,
          },
        })),
      onDataChange: (ctx) => {
        if (!auditEnabled) return;
        recordChange({
          rowId: ctx.rowId,
          column: ctx.columnKey,
          oldValue: ctx.oldValue,
          newValue: ctx.newValue,
        });
      },
      onCellRender: (ctx) => {
        if (!auditEnabled) return undefined;
        if (!isCellEdited(ctx.rowId, ctx.columnKey)) return undefined;
        return {
          className: "rg-cell-edited",
          dataAttrs: {
            "data-edited": "true",
            "data-edited-cell": getCellKey(ctx.rowId, ctx.columnKey),
          },
        };
      },
      getPublicApi: (): AuditPluginApi => ({
        getAuditLogs,
        clearAuditLogs,
        auditLogs,
        getRecentLogs: (limit = 5) => auditLogs.slice(-limit).reverse(),
      }),
    }),
    [auditEnabled, auditLogs, clearAuditLogs, getAuditLogs, isCellEdited, recordChange, rowEditedCount],
  );
};
