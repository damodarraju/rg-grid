import { useCallback, useRef, useState } from "react";

export type AuditLog = {
  rowId: string | number;
  column: string;
  oldValue: unknown;
  newValue: unknown;
  timestamp: number;
  user?: string;
};

export type AuditConfig = {
  enabled: boolean;
  getUser?: () => string;
  onAuditLog?: (log: AuditLog) => void;
  onAuditLogsChange?: (logs: AuditLog[]) => void;
};

export type AuditTrailApi = {
  recordChange: (entry: Omit<AuditLog, "timestamp" | "user">) => void;
  getAuditLogs: () => AuditLog[];
  auditLogs: AuditLog[];
  clearAuditLogs: () => void;
  isCellEdited: (rowId: string | number, column: string) => boolean;
};

const getCellKey = (rowId: string | number, column: string) =>
  `${rowId}::${column}`;

export const useAuditTrail = (config?: AuditConfig): AuditTrailApi => {
  const enabled = config?.enabled ?? false;
  const getUser = config?.getUser;
  const onAuditLog = config?.onAuditLog;
  const onAuditLogsChange = config?.onAuditLogsChange;
  const logsRef = useRef<AuditLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [editedCells, setEditedCells] = useState<Set<string>>(() => new Set());

  const recordChange = useCallback(
    (entry: Omit<AuditLog, "timestamp" | "user">) => {
      if (!enabled) return;

      const log: AuditLog = {
        ...entry,
        timestamp: Date.now(),
        user: getUser?.(),
      };

      logsRef.current = [...logsRef.current, log];
      setAuditLogs((prev) => {
        const next = [...prev, log];
        onAuditLogsChange?.(next);
        return next;
      });
      onAuditLog?.(log);

      const key = getCellKey(entry.rowId, entry.column);
      setEditedCells((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
    },
    [enabled, getUser, onAuditLog, onAuditLogsChange],
  );

  const getAuditLogs = useCallback(() => logsRef.current, []);

  const clearAuditLogs = useCallback(() => {
    logsRef.current = [];
    setAuditLogs(() => {
      onAuditLogsChange?.([]);
      return [];
    });
  }, [onAuditLogsChange]);

  const isCellEdited = useCallback(
    (rowId: string | number, column: string) => {
      return editedCells.has(getCellKey(rowId, column));
    },
    [editedCells],
  );

  return { recordChange, getAuditLogs, auditLogs, clearAuditLogs, isCellEdited };
};
