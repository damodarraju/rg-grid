import { useMemo } from "react";
import {
  useAuditTrail,
  type AuditConfig,
  type AuditLog,
} from "../hooks/useAuditTrail";
import type { GridPlugin } from "./types";

type AuditPluginOptions = {
  audit?: AuditConfig;
  onAuditLog?: (log: AuditLog) => void;
  onAuditLogsChange?: (logs: AuditLog[]) => void;
  showRecentEdits?: boolean;
};

export const useAuditPlugin = <T,>({
  audit,
  onAuditLog,
  onAuditLogsChange,
  showRecentEdits = false,
}: AuditPluginOptions): GridPlugin<T> => {
  const auditEnabled = audit?.enabled ?? false;
  const auditConfig = useMemo(
    () => ({
      enabled: auditEnabled,
      getUser: audit?.getUser,
      onAuditLog,
      onAuditLogsChange,
    }),
    [auditEnabled, audit?.getUser, onAuditLog, onAuditLogsChange],
  );

  const {
    recordChange,
    getAuditLogs,
    clearAuditLogs,
    isCellEdited,
    auditLogs,
  } = useAuditTrail(auditConfig);

  const recentAuditLogs = useMemo(() => {
    if (!showRecentEdits) return [];
    return auditLogs.slice(-5).reverse();
  }, [auditLogs, showRecentEdits]);

  return useMemo(
    () => ({
      name: "audit",
      api: {
        getAuditLogs,
        clearAuditLogs,
        auditLogs,
      },
      hooks: {
        onDataChange: (ctx) => {
          recordChange({
            rowId: ctx.rowId,
            column: ctx.columnKey,
            oldValue: ctx.oldValue,
            newValue: ctx.newValue,
          });
        },
        onCellRender: (ctx) => {
          if (!auditEnabled || !isCellEdited(ctx.rowId, ctx.columnKey)) {
            return undefined;
          }
          return {
            className: " rg-cell-edited",
            dataAttrs: {
              "data-edited": "true",
            },
          };
        },
        renderBelow: () => {
          if (!auditEnabled || !showRecentEdits) return null;
          return (
            <div className="mt-4 rounded-xl border border-grey-100 bg-white-200 p-4">
              <div className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
                Recent edits
              </div>
              {recentAuditLogs.length === 0 ? (
                <p className="text-xs text-grey-300 mt-2">
                  No edits yet. Double-click an editable cell to record a
                  change.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {recentAuditLogs.map((log, index) => (
                    <div
                      key={`${log.rowId}-${log.column}-${log.timestamp}-${index}`}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-grey-300"
                    >
                      <span className="text-dark-200">
                        {log.user ?? "unknown"} edited {log.column} on #
                        {log.rowId}
                      </span>
                      <span className="text-grey-200">
                        {String(log.oldValue)} → {String(log.newValue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        },
      },
    }),
    [
      auditEnabled,
      showRecentEdits,
      recentAuditLogs,
      recordChange,
      getAuditLogs,
      clearAuditLogs,
      auditLogs,
      isCellEdited,
    ],
  );
};
