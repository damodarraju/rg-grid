import React, {
  useState,
  useRef,
  useEffect,
  ReactElement,
  useCallback,
  useMemo,
  useImperativeHandle,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  X,
  ListFilter,
  Tally1,
  ChevronsRight,
  ChevronsLeft,
  Search,
  SearchX,
  GripVertical,
  ChevronDown,
} from "lucide-react";
import PrimaryButton from "./button/primaryButton";
import { Input } from "./input";
import { createPortal } from "react-dom";
import RowsPerPageDropdown from "./rowsPerPage";
import { DarkLightModeSwitch } from "./darkLightModeSwitch";
import { useGridRules, type Rule, type RuleAction } from "../hooks/useGridRules";
import {
  useAuditTrail,
  type AuditLog,
  type AuditConfig,
} from "../hooks/useAuditTrail";
import {
  useWorkflow,
  type WorkflowConfig,
} from "../hooks/useWorkflow";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  sortable?: boolean;
  resizable?: boolean;
  editable?: boolean;
  showFilter?: boolean;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  align?: "left" | "center" | "right";
  render?: (value: any, row: T) => React.ReactNode;
};

export type RGGridHandle = {
  getAuditLogs: () => AuditLog[];
  clearAuditLogs: () => void;
};

export type AdvancedTableProps<T> = {
  data: T[];
  columns: Column<T>[];
  audit?: AuditConfig;
  onAuditLog?: (log: AuditLog) => void;
  onAuditLogsChange?: (logs: AuditLog[]) => void;
  editable?: boolean;
  showRecentEdits?: boolean;
  rules?: Rule<T>[];
  workflow?: WorkflowConfig<T>;
  onStateChange?: (row: T, newState: string) => void;
  defaultPageSize?: number;
  sortable?: boolean;
  resizable?: boolean;
  rowReorderable?: boolean;
  showRowDragHandle?: boolean;
  getRowId?: (row: T, index: number) => string | number;
  maxBodyHeight?: number | string;
  pagination?: boolean;
  searchRightSideElement?: ReactElement;
  loading?: boolean;
  handleRowClicked?: (row: T, index: number, router: any) => void;
  storageKey?: string; // Optional custom storage key for rows per page
  /** Show or hide the built-in light/dark mode toggle. Defaults to true.
   *  Set to false when you control the theme externally via a wrapper:
   *  <div className="rg-theme-dark"><RGGrid ... showThemeSwitch={false} /></div> */
  showThemeSwitch?: boolean;
};

const DEFAULT_STORAGE_KEY = "table_rows_per_page";

// Helper: Get nested value safely
const getValue = (obj: any, key: string): any => {
  if (!obj || !key) return undefined;
  return key.split(".").reduce((acc, part) => {
    if (acc && typeof acc === "object" && part in acc) {
      return acc[part];
    }
    return undefined;
  }, obj);
};

const setValue = (obj: any, key: string, value: any): any => {
  if (!obj || !key || typeof obj !== "object") return obj;
  const parts = key.split(".");
  const root = Array.isArray(obj) ? [...obj] : { ...obj };
  let cursor: any = root;
  let source: any = obj;

  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    const sourceValue = source?.[part];
    const nextBranch =
      sourceValue && typeof sourceValue === "object"
        ? Array.isArray(sourceValue)
          ? [...sourceValue]
          : { ...sourceValue }
        : {};
    cursor[part] = nextBranch;
    cursor = nextBranch;
    source = sourceValue;
  }

  cursor[parts[parts.length - 1]] = value;
  return root;
};

const coerceValue = (raw: string, previous: any) => {
  if (typeof previous === "number") {
    const parsed = Number(raw);
    return Number.isNaN(parsed) ? raw : parsed;
  }
  if (typeof previous === "boolean") {
    const normalized = raw.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
  }
  return raw;
};

type WorkflowTone = "success" | "warning" | "danger" | "info" | "neutral";

const formatWorkflowState = (value: string) => {
  if (!value) return "Unassigned";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const resolveWorkflowTone = (value: string): WorkflowTone => {
  if (!value) return "neutral";
  const normalized = value.toLowerCase();
  if (
    normalized.includes("approve") ||
    normalized.includes("active") ||
    normalized.includes("success") ||
    normalized.includes("complete")
  ) {
    return "success";
  }
  if (
    normalized.includes("reject") ||
    normalized.includes("denied") ||
    normalized.includes("error") ||
    normalized.includes("fail")
  ) {
    return "danger";
  }
  if (
    normalized.includes("review") ||
    normalized.includes("pending") ||
    normalized.includes("risk") ||
    normalized.includes("hold")
  ) {
    return "warning";
  }
  if (
    normalized.includes("draft") ||
    normalized.includes("info") ||
    normalized.includes("queued")
  ) {
    return "info";
  }
  return "neutral";
};

// Helper: Flatten object for searching
const flattenRow = (row: any): string =>
  Object.entries(row)
    .map(([_, v]) =>
      typeof v === "object" && v !== null ? flattenRow(v) : String(v || ""),
    )
    .join(" ");

// Helper: Get rows per page from localStorage (SSR-safe)
const getStoredRowsPerPage = (
  storageKey: string,
  defaultValue: number,
): number | "all" => {
  if (typeof window === "undefined") return defaultValue;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === "all") return "all";
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // localStorage may be blocked (private mode, etc.) — fall back silently
  }
  return defaultValue;
};

// Helper: Get URL params
const getUrlParams = () => {
  if (typeof window === "undefined") return { page: null, pageSize: null };
  const params = new URLSearchParams(window.location.search);
  const page = params.get("page");
  const pageSize = params.get("pageSize");
  return {
    page: page ? parseInt(page, 10) : null,
    pageSize: pageSize ? parseInt(pageSize, 10) : null,
  };
};

function AdvancedTableInner<T extends Record<string, any>>(
  {
    data = [],
    columns = [],
    audit,
    onAuditLog,
    onAuditLogsChange,
    editable = false,
    showRecentEdits = false,
    rules,
    workflow,
    onStateChange,
    defaultPageSize = 10,
    sortable = true,
    resizable = true,
    rowReorderable = true,
    showRowDragHandle = true,
    getRowId,
    maxBodyHeight,
    pagination = true,
    searchRightSideElement,
    loading = false,
    handleRowClicked,
    storageKey = DEFAULT_STORAGE_KEY,
    showThemeSwitch = true,
  }: AdvancedTableProps<T>,
  ref: React.Ref<RGGridHandle>,
) {
  // Theme — SSR-safe: start with light, hydrate after first client paint.
  //
  // When showThemeSwitch={true}  → reads/writes localStorage; applies rg-theme-{theme}
  //                                 directly on this wrapper.
  // When showThemeSwitch={false} → does NOT read localStorage and does NOT apply
  //                                 rg-theme-* to this wrapper, so the ancestor class
  //                                 (e.g. <div className="rg-theme-light">) is respected.
  //                                 For the detached portal we detect html.dark instead.
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    if (!showThemeSwitch) {
      // External theme control: detect from the html element so the portal matches.
      // Do NOT read localStorage — the wrapper class is the source of truth.
      try {
        const isDark = document.documentElement.classList.contains("dark");
        setTheme(isDark ? "dark" : "light");
      } catch {
        // ignore
      }
      return;
    }

    try {
      const stored = localStorage.getItem("rg-theme") as
        | "light"
        | "dark"
        | null;
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      const initial =
        stored === "light" || stored === "dark"
          ? stored
          : systemDark
            ? "dark"
            : "light";
      setTheme(initial);
      document.documentElement.classList.toggle("dark", initial === "dark");
    } catch {
      // localStorage may be blocked — fall back to light
    }
  }, [showThemeSwitch]);

  // Framework-agnostic readiness flag — resolves after first client paint
  const [isRouterReady, setIsRouterReady] = useState(false);
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeData = Array.isArray(data) ? data : [];
  const [tableData, setTableData] = useState<T[]>(safeData);
  const resolvedMaxBodyHeight =
    typeof maxBodyHeight === "number"
      ? `${maxBodyHeight}px`
      : maxBodyHeight || "min(720px, calc(100svh - 220px))";

  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "",
    direction: "asc",
  });
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [originalColumnWidths, setOriginalColumnWidths] = useState<
    Record<string, number>
  >({});
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState<number | "all">(
    defaultPageSize,
  );
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const isInitialMount = useRef(true);
  const isUserAction = useRef(false); // Track user-initiated changes
  const draggedColumn = useRef<string | null>(null);
  const dragOverColumn = useRef<string | null>(null);
  const isDragging = useRef(false);
  const draggedRowId = useRef<string | null>(null);
  const isRowDragging = useRef(false);
  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);
  const rowIdMapRef = useRef(new WeakMap<object, string>());
  const rowIdCounter = useRef(0);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const flipPositionsRef = useRef<Map<string, number> | null>(null);
  const lastReorderTargetRef = useRef<string | null>(null);
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    column: string;
  } | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);
  const [workflowPopover, setWorkflowPopover] = useState<{
    rowId: string;
    column: string;
    row: T;
    currentState: string;
    options: string[];
    top: number;
    left: number;
  } | null>(null);
  const workflowPopoverRef = useRef<HTMLDivElement>(null);

  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>(
    {},
  );
  const [openFilterCol, setOpenFilterCol] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popoverPosition, setPopoverPosition] = useState<{
    top: number;
    left: number;
  }>({
    top: 0,
    left: 0,
  });
  const [ruleTooltip, setRuleTooltip] = useState<{
    message: string;
    action: RuleAction;
    top: number;
    left: number;
  } | null>(null);

  const storedRowsPerPageRef = useRef<number | "all">(defaultPageSize);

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

  const workflowApi = useWorkflow<T>(workflow, { getValue });
  const workflowColumnKey = workflow ? String(workflow.column) : null;

  const recentAuditLogs = useMemo(() => {
    if (!showRecentEdits) return [];
    return auditLogs.slice(-5).reverse();
  }, [auditLogs, showRecentEdits]);

  useImperativeHandle(
    ref,
    () => ({
      getAuditLogs,
      clearAuditLogs,
    }),
    [getAuditLogs, clearAuditLogs],
  );

  const showRuleTooltip = useCallback(
    (
      event: React.MouseEvent<HTMLElement>,
      message: string,
      action: RuleAction,
    ) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const viewportWidth =
        typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
      const tooltipWidth = 280;
      const gutter = 12;
      const rawLeft = rect.left + window.scrollX;
      const maxLeft = window.scrollX + viewportWidth - tooltipWidth - gutter;
      const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));
      const top = rect.bottom + window.scrollY + 8;
      setRuleTooltip({
        message,
        action,
        top,
        left: clampedLeft,
      });
    },
    [],
  );

  const hideRuleTooltip = useCallback(() => {
    setRuleTooltip(null);
  }, []);

  useEffect(() => {
    setTableData(safeData);
  }, [safeData]);

  useEffect(() => {
    if (!editingCell) return;
    const focusInput = () => {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    };
    requestAnimationFrame(focusInput);
  }, [editingCell]);

  useEffect(() => {
    const handleScroll = () => {
      setRuleTooltip(null);
      setWorkflowPopover(null);
    };
    const node = tableRef.current;
    if (node) {
      node.addEventListener("scroll", handleScroll, { passive: true });
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      if (node) {
        node.removeEventListener("scroll", handleScroll);
      }
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const rowObjectIndexMap = useMemo(() => {
    const map = new WeakMap<object, number>();
    tableData.forEach((row, idx) => {
      if (row && typeof row === "object") {
        map.set(row as object, idx);
      }
    });
    return map;
  }, [tableData]);



  const captureRowPositions = () => {
    const positions = new Map<string, number>();
    rowRefs.current.forEach((rowEl, id) => {
      positions.set(id, rowEl.getBoundingClientRect().top);
    });
    return positions;
  };

  useEffect(() => {
    if (!flipPositionsRef.current) return;

    const previousPositions = flipPositionsRef.current;
    flipPositionsRef.current = null;

    const animatedRows: Array<() => void> = [];

    rowRefs.current.forEach((rowEl, id) => {
      const prevTop = previousPositions.get(id);
      if (prevTop === undefined) return;

      const nextTop = rowEl.getBoundingClientRect().top;
      const delta = prevTop - nextTop;

      if (delta === 0) return;

      rowEl.style.transition = "transform 0s";
      rowEl.style.transform = `translateY(${delta}px)`;

      animatedRows.push(() => {
        rowEl.style.transition = "transform 180ms ease";
        rowEl.style.transform = "";
      });
    });

    if (animatedRows.length === 0) return;

    requestAnimationFrame(() => {
      animatedRows.forEach((animate) => animate());
    });
  }, [tableData]);

  const resolveRowId = useCallback(
    (row: T, index: number) => {
      const resolved = getRowId?.(row, index);
      if (resolved !== undefined && resolved !== null) {
        return String(resolved);
      }

      if (row && typeof row === "object") {
        const candidate = (row as any)?.id ?? (row as any)?.key;
        if (candidate !== undefined && candidate !== null) {
          return String(candidate);
        }

        const existing = rowIdMapRef.current.get(row as object);
        if (existing) return existing;
        const generated = `row-${rowIdCounter.current++}`;
        rowIdMapRef.current.set(row as object, generated);
        return generated;
      }

      if (row !== undefined && row !== null) {
        return String(row);
      }

      return String(index);
    },
    [getRowId],
  );

  // Sync initial state from URL/localStorage after mount to avoid SSR mismatch
  useEffect(() => {
    const stored = getStoredRowsPerPage(storageKey, defaultPageSize);
    storedRowsPerPageRef.current = stored;

    const urlParams = getUrlParams();
    const initialPage =
      urlParams.page && urlParams.page > 0 ? urlParams.page : 1;
    const initialPageSize =
      urlParams.pageSize && urlParams.pageSize > 0
        ? urlParams.pageSize
        : stored;

    setCurrentPage(initialPage);
    setRowsPerPage(initialPageSize);
    setIsRouterReady(true);
  }, [storageKey, defaultPageSize]);

  // Sync state with URL on browser back/forward navigation
  useEffect(() => {
    if (!isRouterReady) return;

    const handlePopState = () => {
      const urlParams = getUrlParams();
      const newPage = urlParams.page && urlParams.page > 0 ? urlParams.page : 1;
      const newPageSize =
        urlParams.pageSize && urlParams.pageSize > 0
          ? urlParams.pageSize
          : storedRowsPerPageRef.current;

      if (newPage !== currentPage) setCurrentPage(newPage);
      if (newPageSize !== rowsPerPage) setRowsPerPage(newPageSize);
    };

    // Initial sync from URL params (only on mount)
    if (isInitialMount.current) {
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
      );
      const urlPage = params.get("page")
        ? parseInt(params.get("page")!, 10)
        : null;
      const urlPageSize = params.get("pageSize")
        ? parseInt(params.get("pageSize")!, 10)
        : null;

      if (urlPage && urlPage > 0 && urlPage !== currentPage) {
        setCurrentPage(urlPage);
      }
      if (urlPageSize && urlPageSize > 0 && urlPageSize !== rowsPerPage) {
        setRowsPerPage(urlPageSize);
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isRouterReady]);

  // Update URL when page or pageSize changes (only for user actions)
  useEffect(() => {
    if (
      !isRouterReady ||
      isInitialMount.current ||
      loading ||
      !isUserAction.current
    ) {
      isInitialMount.current = false;
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const targetPage = String(currentPage);
    const targetPageSize = rowsPerPage !== "all" ? String(rowsPerPage) : null;

    // Check if URL update is needed
    const pageMatches = params.get("page") === targetPage;
    const pageSizeMatches =
      rowsPerPage === "all"
        ? !params.get("pageSize")
        : params.get("pageSize") === targetPageSize;

    if (pageMatches && pageSizeMatches) {
      isUserAction.current = false;
      return;
    }

    if (rowsPerPage !== "all") {
      params.set("page", targetPage);
      params.set("pageSize", targetPageSize!);
    } else {
      params.delete("page");
      params.delete("pageSize");
    }

    const newUrl =
      window.location.pathname +
      (params.toString() ? `?${params.toString()}` : "") +
      window.location.hash;

    window.history.replaceState(window.history.state, "", newUrl);

    isUserAction.current = false;
  }, [currentPage, rowsPerPage, isRouterReady, loading]);

  // Handle row click
  const handleRowClick = (row: T, index: number) => {
    if (isRowDragging.current) return;
    if (handleRowClicked) {
      handleRowClicked(row, index, null);
    }
  };

  // Initialize column widths and order
  useEffect(() => {
    if (safeColumns.length === 0 || !containerRef.current) return;
    const containerWidth = containerRef.current.offsetWidth;

    const fixedWidthTotal = safeColumns.reduce(
      (sum, col) => sum + (col.width || 0),
      0,
    );
    const flexibleColumns = safeColumns.filter((col) => !col.width);
    const flexibleWidth =
      flexibleColumns.length > 0
        ? (containerWidth - fixedWidthTotal) / flexibleColumns.length
        : 0;

    const initialWidths: Record<string, number> = {};
    safeColumns.forEach((col) => {
      const min = col.minWidth || 80;
      initialWidths[String(col.key)] = Math.max(
        col.width || flexibleWidth || 150,
        min,
      );
    });
    setColumnWidths(initialWidths);
    setOriginalColumnWidths(initialWidths);

    // Initialize column order
    setColumnOrder(safeColumns.map((col) => String(col.key)));
  }, [safeColumns]);

  // Get ordered columns
  const orderedColumns =
    columnOrder.length > 0
      ? (columnOrder
          .map((key) => safeColumns.find((col) => String(col.key) === key))
          .filter(Boolean) as Column<T>[])
      : safeColumns;

  // Sorting
  const handleSort = (colKey: string) => {
    if (!sortable) return;
    if (sortConfig.key === colKey) {
      if (sortConfig.direction === "asc") {
        setSortConfig({ key: colKey, direction: "desc" });
      } else {
        setSortConfig({ key: "", direction: "asc" });
      }
      return;
    }
    setSortConfig({ key: colKey, direction: "asc" });
  };

  const sortedData = sortConfig.key
    ? [...tableData].sort((a, b) => {
        const valA = getValue(a, sortConfig.key) ?? "";
        const valB = getValue(b, sortConfig.key) ?? "";
        return (
          String(valA).localeCompare(String(valB), undefined, {
            numeric: true,
          }) * (sortConfig.direction === "asc" ? 1 : -1)
        );
      })
    : [...tableData];

  // Filtering
  const filteredData = sortedData.filter((row) =>
    Object.keys(activeFilters).every((filterKey) => {
      const selectedValues = activeFilters[filterKey];
      if (!selectedValues?.length) return true;

      const rowValue = getValue(row, filterKey);

      if (Array.isArray(rowValue)) {
        return rowValue.some((item) =>
          selectedValues.includes(item?.name || item),
        );
      }
      return selectedValues.includes(String(rowValue));
    }),
  );

  // Searching
  const searchedData = filteredData.filter((row) =>
    flattenRow(row).toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // Pagination bounds
  useEffect(() => {
    if (rowsPerPage === "all" || loading || searchedData.length === 0) return;

    const maxPage = Math.ceil(searchedData.length / rowsPerPage) || 1;
    if (currentPage > maxPage) {
      isUserAction.current = false; // Not a user action
      setCurrentPage(maxPage);
    }
  }, [searchedData, rowsPerPage, currentPage, loading]);

  const startIndex =
    (currentPage - 1) *
    (rowsPerPage === "all" ? searchedData.length : rowsPerPage);
  const effectiveRowsPerPage =
    rowsPerPage === "all" ? searchedData.length : rowsPerPage;

  const paginatedData = pagination
    ? searchedData.slice(startIndex, startIndex + effectiveRowsPerPage)
    : searchedData;

  const resolveRuleRowId = useCallback(
    (row: T, index: number) => {
      const mappedIndex =
        row && typeof row === "object"
          ? rowObjectIndexMap.get(row as object)
          : undefined;
      const fallbackIndex = mappedIndex ?? startIndex + index;
      return resolveRowId(row, fallbackIndex);
    },
    [resolveRowId, rowObjectIndexMap, startIndex],
  );

  const { getCellMeta } = useGridRules<T>(paginatedData, rules, {
    getRowId: resolveRuleRowId,
    getValue,
  });


  // Resize column
  const handleResize = (
    colKey: string,
    e: React.MouseEvent,
    minWidth = 80,
    maxWidth = 500,
  ) => {
    if (!resizable) return;
    const startX = e.clientX;
    const currentWidth = columnWidths[colKey];

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaWidth = moveEvent.clientX - startX;
      const newWidth = Math.min(
        Math.max(currentWidth + deltaWidth, minWidth),
        maxWidth,
      );
      setColumnWidths((prev) => ({ ...prev, [colKey]: newWidth }));
    };

    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  // Reset column width to original on double click
  const handleResizeDoubleClick = (colKey: string) => {
    if (!resizable) return;
    setColumnWidths((prev) => ({
      ...prev,
      [colKey]: originalColumnWidths[colKey],
    }));
  };

  const handleDragStart = (e: React.DragEvent, colKey: string) => {
    // Don't start drag if clicking on resize handle or filter icon
    const target = e.target as HTMLElement;

    // Check if we're on the resize handle or any of its children
    if (
      target.hasAttribute("data-resize-handle") ||
      target.closest("[data-resize-handle]") ||
      target.hasAttribute("data-filter-icon") ||
      target.closest("[data-filter-icon]")
    ) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    draggedColumn.current = colKey;
    isDragging.current = true;
    e.dataTransfer.effectAllowed = "move";

    // Make the drag image semi-transparent
    const headerElement = e.currentTarget as HTMLElement;
    headerElement.style.opacity = "0.5";
  };

  const handleDragOver = (e: React.DragEvent, colKey: string) => {
    e.preventDefault();
    if (!isDragging.current) return;
    dragOverColumn.current = colKey;
  };

  const handleDrop = (e: React.DragEvent, targetColKey: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedColumn.current || draggedColumn.current === targetColKey) {
      draggedColumn.current = null;
      dragOverColumn.current = null;
      isDragging.current = false;
      return;
    }

    const newOrder = [...columnOrder];
    const draggedIdx = newOrder.indexOf(draggedColumn.current);
    const targetIdx = newOrder.indexOf(targetColKey);

    // Remove dragged column and insert at target position
    newOrder.splice(draggedIdx, 1);
    newOrder.splice(targetIdx, 0, draggedColumn.current);

    setColumnOrder(newOrder);
    draggedColumn.current = null;
    dragOverColumn.current = null;
    isDragging.current = false;
  };

  const handleDragEnd = (e: React.DragEvent) => {
    // Reset opacity
    const headerElement = e.currentTarget as HTMLElement;
    headerElement.style.opacity = "1";

    // Don't immediately clear the refs - let the global drop handler do its job first
    setTimeout(() => {
      draggedColumn.current = null;
      dragOverColumn.current = null;
      isDragging.current = false;
    }, 150);
  };

  // Filters
  const toggleFilterValue = (filterKey: string, value: string) => {
    setActiveFilters((prev) => {
      const selected = prev[filterKey] || [];
      return {
        ...prev,
        [filterKey]: selected.includes(value)
          ? selected.filter((v) => v !== value)
          : [...selected, value],
      };
    });
  };

  const handleSelectAll = (colKey: string, options: string[]) => {
    const allSelected = (activeFilters[colKey] || []).length === options.length;
    setActiveFilters((prev) => ({
      ...prev,
      [colKey]: allSelected ? [] : options,
    }));
  };

  const getUniqueValues = (colKey: string): string[] => {
    if (!tableData.length) return [];
    const values = tableData.flatMap((row) => {
      const value = getValue(row, colKey);
      if (Array.isArray(value)) return value.map((v) => v?.name || String(v));
      return value ? [String(value)] : [];
    });
    return [...new Set(values)];
  };

  const canReorderRows = rowReorderable && !sortConfig.key;
  const showRowHandle = rowReorderable && showRowDragHandle;
  const rowHandleWidth = 36;

  const cleanupRowDrag = () => {
    draggedRowId.current = null;
    isRowDragging.current = false;
    lastReorderTargetRef.current = null;
    setDragOverRowId(null);
    setDraggingRowId(null);
  };

  const handleRowDragStart = (e: React.DragEvent, rowId: string) => {
    if (!canReorderRows) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        "button, a, input, select, textarea, [data-row-no-drag]",
      ) &&
      !target.closest("[data-row-drag-handle]")
    ) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    draggedRowId.current = rowId;
    isRowDragging.current = true;
    setDraggingRowId(rowId);
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", rowId);
    } catch {
      // noop
    }
  };

  const handleRowDragOver = (e: React.DragEvent, rowId: string) => {
    if (!isRowDragging.current || !canReorderRows || !draggedRowId.current) {
      return;
    }
    e.preventDefault();
    if (dragOverRowId !== rowId) {
      setDragOverRowId(rowId);
    }

    const sourceRowId = draggedRowId.current;
    if (sourceRowId === rowId) return;
    if (lastReorderTargetRef.current === rowId) return;
    lastReorderTargetRef.current = rowId;

    flipPositionsRef.current = captureRowPositions();
    setTableData((prev) => {
      const idToIndex = new Map<string, number>();
      prev.forEach((row, idx) => {
        idToIndex.set(resolveRowId(row, idx), idx);
      });

      const fromIndex = idToIndex.get(sourceRowId);
      const toIndex = idToIndex.get(rowId);

      if (
        fromIndex === undefined ||
        toIndex === undefined ||
        fromIndex === toIndex
      ) {
        return prev;
      }

      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleRowDrop = (e: React.DragEvent, targetRowId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedRowId.current || draggedRowId.current === targetRowId) {
      cleanupRowDrag();
      return;
    }

    if (lastReorderTargetRef.current === targetRowId) {
      cleanupRowDrag();
      return;
    }

    const sourceRowId = draggedRowId.current;
    flipPositionsRef.current = captureRowPositions();

    setTableData((prev) => {
      const idToIndex = new Map<string, number>();
      prev.forEach((row, idx) => {
        idToIndex.set(resolveRowId(row, idx), idx);
      });

      const fromIndex = idToIndex.get(sourceRowId);
      const toIndex = idToIndex.get(targetRowId);

      if (
        fromIndex === undefined ||
        toIndex === undefined ||
        fromIndex === toIndex
      ) {
        return prev;
      }

      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });

    cleanupRowDrag();
  };

  const handleRowDragEnd = () => {
    cleanupRowDrag();
  };

  const beginCellEdit = (
    rowId: string,
    columnKey: string,
    value: any,
  ) => {
    setEditingCell({ rowId, column: columnKey });
    setEditingValue(value === null || value === undefined ? "" : String(value));
  };

  const cancelCellEdit = () => {
    setEditingCell(null);
  };

  const commitCellEdit = (rowId: string, columnKey: string) => {
    const targetRow = tableData.find(
      (row, idx) => resolveRowId(row, idx) === rowId,
    );

    if (!targetRow) {
      setEditingCell(null);
      return;
    }

    const oldValue = getValue(targetRow, columnKey);
    const newValue = coerceValue(editingValue, oldValue);

    if (Object.is(oldValue, newValue)) {
      setEditingCell(null);
      return;
    }

    setTableData((prev) =>
      prev.map((row, idx) => {
        const currentRowId = resolveRowId(row, idx);
        if (currentRowId !== rowId) return row;
        return setValue(row, columnKey, newValue);
      }),
    );

    recordChange({
      rowId,
      column: columnKey,
      oldValue,
      newValue,
    });

    setEditingCell(null);
  };
  
  const closeWorkflowPopover = useCallback(() => {
    setWorkflowPopover(null);
  }, []);

  const openWorkflowPopover = useCallback(
    (
      event: React.MouseEvent<HTMLElement>,
      rowId: string,
      row: T,
      columnKey: string,
    ) => {
      if (!workflowApi || !workflow) return;
      const currentState = workflowApi.getState(row);
      const options = workflowApi.getAllowedTransitions(currentState);
      if (!workflowApi.allowTransitions || options.length === 0) return;

      if (
        workflowPopover &&
        workflowPopover.rowId === rowId &&
        workflowPopover.column === columnKey
      ) {
        setWorkflowPopover(null);
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const viewportWidth =
        typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
      const popoverWidth = 220;
      const gutter = 12;
      const rawLeft = rect.left + window.scrollX;
      const maxLeft = window.scrollX + viewportWidth - popoverWidth - gutter;
      const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));

      setWorkflowPopover({
        rowId,
        column: columnKey,
        row,
        currentState,
        options,
        top: rect.bottom + window.scrollY + 8,
        left: clampedLeft,
      });
    },
    [workflowApi, workflow, workflowPopover],
  );

  const handleWorkflowChange = useCallback(
    (rowId: string, row: T, columnKey: string, nextState: string) => {
      if (!workflowApi || !workflow) return;

      const currentState = workflowApi.getState(row);
      if (!nextState || currentState === nextState) return;
      if (workflow.states.length > 0 && !workflow.states.includes(nextState)) {
        return;
      }
      if (!workflowApi.canTransition(currentState, nextState)) return;

      const nextRow = setValue(row, columnKey, nextState);

      setTableData((prev) =>
        prev.map((item, idx) => {
          const currentRowId = resolveRowId(item, idx);
          if (currentRowId !== rowId) return item;
          return nextRow;
        }),
      );

      recordChange({
        rowId,
        column: columnKey,
        oldValue: currentState,
        newValue: nextState,
      });

      onStateChange?.(nextRow, nextState);
      setWorkflowPopover(null);
    },
    [workflowApi, workflow, recordChange, onStateChange, resolveRowId],
  );

  const handleFilterIconClick = (
    e: React.MouseEvent<SVGSVGElement, MouseEvent>,
    colKey: string,
  ) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
    const popoverWidth = 220; // minWidth(200) + padding; used for clamping
    const gutter = 12;
    const rawLeft = rect.left + window.scrollX;
    const maxLeft = window.scrollX + viewportWidth - popoverWidth - gutter;
    const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));
    setPopoverPosition({
      top: rect.bottom + window.scrollY + 4,
      left: clampedLeft,
    });
    setOpenFilterCol(openFilterCol === colKey ? null : colKey);
  };

  const removeChip = (colKey: string, value: string) => {
    setActiveFilters((prev) => ({
      ...prev,
      [colKey]: prev[colKey].filter((v) => v !== value),
    }));
  };

  const clearAllFilters = () => {
    setActiveFilters({});
    isUserAction.current = true; // User action
    setCurrentPage(1);
  };

  // Update setCurrentPage to track user actions
  const handlePageChange = (newPage: number | ((prev: number) => number)) => {
    isUserAction.current = true; // Mark as user action
    setCurrentPage(newPage);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setOpenFilterCol(null);
      }
      if (
        workflowPopoverRef.current &&
        !workflowPopoverRef.current.contains(event.target as Node)
      ) {
        setWorkflowPopover(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Add global drop handler to catch drops outside table
  useEffect(() => {
    const handleGlobalDrop = (e: DragEvent) => {
      e.preventDefault();

      if (!tableRef.current || !draggedColumn.current || !isDragging.current) {
        return;
      }

      const tableRect = tableRef.current.getBoundingClientRect();
      const dropX = e.clientX;
      const dropY = e.clientY;

      const padding = 50; // Increased padding for easier removal
      const isOutside =
        dropX < tableRect.left - padding ||
        dropX > tableRect.right + padding ||
        dropY < tableRect.top - padding ||
        dropY > tableRect.bottom + padding;

      if (isOutside) {
        const columnToRemove = draggedColumn.current;
        setColumnOrder((prevOrder) => {
          const newOrder = prevOrder.filter((key) => key !== columnToRemove);
          return newOrder;
        });

        // Clean up
        draggedColumn.current = null;
        dragOverColumn.current = null;
        isDragging.current = false;
      }
    };

    const handleGlobalDragOver = (e: DragEvent) => {
      if (isDragging.current) {
        e.preventDefault();
      }
    };

    document.addEventListener("drop", handleGlobalDrop, true); // Use capture phase
    document.addEventListener("dragover", handleGlobalDragOver, true);

    return () => {
      document.removeEventListener("drop", handleGlobalDrop, true);
      document.removeEventListener("dragover", handleGlobalDragOver, true);
    };
  }, []);

  return (
    <div
      className={`rg-grid overflow-x-hidden${
        showThemeSwitch ? ` rg-theme-${theme}` : ""
      }`}
    >
      <div ref={containerRef} className="w-full relative">
        {/* Search */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-2 sm:gap-3 mt-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <div className="relative flex-1 min-w-[200px] w-full sm:max-w-sm">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-grey-300 pointer-events-none"
              />
              <Input
                placeholder="Search…"
                className="pl-9 bg-white rounded-lg border border-grey-100 py-2 text-xs sm:text-sm outline-none transition-colors hover:border-grey-200 focus:border-primary-400"
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  isUserAction.current = true;
                  setCurrentPage(1);
                }}
              />
            </div>
            {searchRightSideElement}
            {/* Theme switch — hidden when showThemeSwitch={false} */}
            {showThemeSwitch && <DarkLightModeSwitch onChange={setTheme} />}
          </div>
        </div>

        {/* Active Filter Chips */}
        {Object.entries(activeFilters).some(
          ([_, values]) => values.length > 0,
        ) && (
          <div className="flex flex-wrap gap-2 mb-3 items-center">
            {Object.entries(activeFilters).map(([colKey, values]) =>
              values.map((val) => (
                <span
                  key={`${colKey}-${val}`}
                  className="inline-flex items-center gap-1.5 bg-primary-100 text-primary-600 border border-primary-200 px-2.5 py-0.5 rounded-full text-xs font-medium"
                >
                  <span>
                    {safeColumns.find((c) => String(c.key) === colKey)?.label ||
                      colKey}
                    : {val}
                  </span>
                  <button
                    aria-label={`Remove filter ${val}`}
                    className="rounded-full hover:bg-primary-200 transition-colors p-0.5 cursor-pointer"
                    onClick={() => removeChip(colKey, val)}
                  >
                    <X size={11} />
                  </button>
                </span>
              )),
            )}
            <button
              onClick={clearAllFilters}
              className="text-xs text-grey-300 hover:text-dark-300 font-medium transition-colors underline underline-offset-2 ml-1"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Table Card: table + pagination unified */}
        <div className="rounded-xl border border-grey-100 shadow-sm overflow-hidden bg-[var(--rg-bg-surface)]">
          <div
            ref={tableRef}
            className="w-full relative overflow-y-auto overflow-x-hidden overscroll-contain bg-[var(--rg-bg-surface)]"
            style={{
              maxHeight: resolvedMaxBodyHeight,
              WebkitOverflowScrolling: "touch",
              touchAction: "pan-y",
            }}
          >
            <div
              className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              <table className="table-fixed min-w-full w-max sm:w-full">
                <colgroup>
                  {showRowHandle && (
                    <col
                      style={{
                        width: `${rowHandleWidth}px`,
                        minWidth: `${rowHandleWidth}px`,
                      }}
                    />
                  )}
                  {orderedColumns.map((col, idx) => {
                    const baseWidth = columnWidths[col.key as string];
                    if (idx === orderedColumns.length - 1) {
                      return (
                        <col
                          key={String(col.key)}
                          style={{
                            width: "auto",
                            minWidth: `${col.minWidth || 80}px`,
                          }}
                        />
                      );
                    }
                    return (
                      <col
                        key={String(col.key)}
                        style={{
                          width: `${baseWidth}px`,
                          minWidth: `${col.minWidth || 80}px`,
                        }}
                      />
                    );
                  })}
                </colgroup>
                <thead className="sticky top-0 z-20">
                  <tr className="bg-white-200 text-left border-b border-grey-100">
                    {showRowHandle && (
                      <th
                        className="px-2 sm:px-3 py-2.5 sm:py-3 text-center text-grey-300"
                        aria-label="Reorder"
                      >
                        <GripVertical
                          size={14}
                          className="inline-block text-[var(--rg-text-subtle)]"
                        />
                        <span className="sr-only">Reorder</span>
                      </th>
                    )}
                    {orderedColumns.map((col) => (
                      <th
                        key={String(col.key)}
                        className={`relative whitespace-nowrap overflow-hidden ${
                          dragOverColumn.current === String(col.key) &&
                          isDragging.current
                            ? "bg-primary-100"
                            : ""
                        }`}
                        style={{
                          minWidth: `${col.minWidth || 80}px`,
                          maxWidth: `${col.maxWidth || 500}px`,
                        }}
                        draggable
                        onDragStart={(e) => handleDragStart(e, String(col.key))}
                        onDragOver={(e) => handleDragOver(e, String(col.key))}
                        onDrop={(e) => handleDrop(e, String(col.key))}
                        onDragEnd={handleDragEnd}
                      >
                        <div className="group flex justify-between items-center px-3 sm:px-4 py-2.5 sm:py-3 cursor-move">
                          <div
                            className={`flex items-center gap-1.5 truncate flex-1 min-w-0 ${
                              col.sortable !== false
                                ? "cursor-pointer select-none"
                                : ""
                            } ${
                              col.align === "center"
                                ? "justify-center"
                                : col.align === "right"
                                  ? "justify-end"
                                  : ""
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (col.sortable !== false) {
                                handleSort(String(col.key));
                              }
                            }}
                          >
                            <span className="truncate text-[11px] sm:text-xs font-semibold text-grey-300 uppercase tracking-wider">
                              {col.label}
                            </span>
                            {sortable && col.sortable !== false ? (
                              sortConfig.key === String(col.key) ? (
                                sortConfig.direction === "asc" ? (
                                  <ArrowUp
                                    size={13}
                                    className="text-primary-400 flex-shrink-0"
                                  />
                                ) : (
                                  <ArrowDown
                                    size={13}
                                    className="text-primary-400 flex-shrink-0"
                                  />
                                )
                              ) : (
                                <ArrowUp
                                  size={13}
                                  className="text-grey-200 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                                />
                              )
                            ) : null}
                          </div>
                          {col.showFilter && (
                            <div
                              data-filter-icon
                              className="flex-shrink-0 mr-4 sm:mr-5 ml-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ListFilter
                                size={14}
                                className={`cursor-pointer transition-colors ${
                                  (activeFilters[String(col.key)] || [])
                                    .length > 0
                                    ? "text-primary-400"
                                    : "text-grey-300 hover:text-dark-300"
                                }`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleFilterIconClick(e, String(col.key));
                                }}
                              />
                            </div>
                          )}
                        </div>
                        {col.resizable !== false && (
                          <div
                            data-resize-handle
                            className="absolute top-0 right-0 h-full w-4 flex items-center justify-center cursor-col-resize z-10 hover:bg-grey-100 transition-colors"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleResize(
                                String(col.key),
                                e,
                                col.minWidth || 80,
                                col.maxWidth || 500,
                              );
                            }}
                            onDoubleClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleResizeDoubleClick(String(col.key));
                            }}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            onDragStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            title="Drag to resize · double-click to reset"
                            draggable={false}
                          >
                            <Tally1
                              size={16}
                              className="text-grey-200 pointer-events-none"
                            />
                          </div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-grey-100">
                  {loading ? (
                    [...Array(effectiveRowsPerPage)].map((_, i) => (
                      <tr key={`skeleton-${i}`} className="animate-pulse">
                        {showRowHandle && (
                          <td className="px-2 sm:px-3 py-2.5 sm:py-3.5">
                            <div className="h-3 w-3 rounded-full bg-grey-100" />
                          </td>
                        )}
                        {orderedColumns.map((_, idx) => (
                          <td
                            key={idx}
                            className="px-3 sm:px-4 py-2.5 sm:py-3.5"
                          >
                            <div
                              className={`h-3.5 bg-grey-100 rounded-full ${
                                idx % 4 === 0
                                  ? "w-2/5"
                                  : idx % 4 === 1
                                    ? "w-3/4"
                                    : idx % 4 === 2
                                      ? "w-1/2"
                                      : "w-2/3"
                              }`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : paginatedData.length > 0 ? (
                    paginatedData.map((row, rowIndex) => {
                      const absoluteRowIndex = startIndex + rowIndex;
                      const rowId =
                        row && typeof row === "object"
                          ? resolveRowId(
                              row,
                              rowObjectIndexMap.get(row as object) ??
                                absoluteRowIndex,
                            )
                          : resolveRowId(row, absoluteRowIndex);
                      const isRowDragOver = dragOverRowId === rowId;
                      const isRowDraggingActive = draggingRowId === rowId;
                      return (
                        <tr
                          key={rowId}
                          ref={(node) => {
                            if (node) {
                              rowRefs.current.set(rowId, node);
                            } else {
                              rowRefs.current.delete(rowId);
                            }
                          }}
                          draggable={canReorderRows && !showRowHandle}
                          onDragStart={
                            showRowHandle
                              ? undefined
                              : (e) => handleRowDragStart(e, rowId)
                          }
                          onDragEnd={
                            showRowHandle ? undefined : () => handleRowDragEnd()
                          }
                          onDragOver={(e) => handleRowDragOver(e, rowId)}
                          onDrop={(e) => handleRowDrop(e, rowId)}
                          aria-grabbed={isRowDraggingActive}
                          title={
                            canReorderRows && !showRowHandle
                              ? "Drag to reorder row"
                              : rowReorderable
                                ? "Clear sorting to reorder rows"
                                : undefined
                          }
                          className={`bg-white transition-colors duration-100 hover:bg-white-150 ${
                            handleRowClicked ? "cursor-pointer" : ""
                          } ${
                            canReorderRows && !showRowHandle
                              ? "cursor-grab active:cursor-grabbing"
                              : ""
                          } ${
                            isRowDragOver ? "bg-primary-100" : ""
                          } ${isRowDraggingActive ? "opacity-60" : ""}`}
                          onClick={() => handleRowClick(row, rowIndex)}
                        >
                          {showRowHandle && (
                            <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-center">
                              <button
                                type="button"
                                className={`inline-flex items-center justify-center p-0.5 bg-transparent border-0 shadow-none focus:outline-none focus-visible:ring-0 ${
                                  canReorderRows
                                    ? "cursor-grab text-[var(--rg-text-subtle)] hover:text-[var(--rg-text-primary)] active:cursor-grabbing"
                                    : "cursor-not-allowed text-[var(--rg-text-placeholder)]"
                                }`}
                                data-row-drag-handle
                                draggable={canReorderRows}
                                onDragStart={(e) =>
                                  handleRowDragStart(e, rowId)
                                }
                                onDragEnd={handleRowDragEnd}
                                onClick={(e) => e.stopPropagation()}
                                onMouseDown={(e) => e.stopPropagation()}
                                aria-label={
                                  canReorderRows
                                    ? "Reorder row"
                                    : "Clear sorting to reorder rows"
                                }
                                title={
                                  canReorderRows
                                    ? "Drag to reorder row"
                                    : "Clear sorting to reorder rows"
                                }
                              >
                                <GripVertical size={14} />
                              </button>
                            </td>
                          )}
                          {orderedColumns.map((col) => {
                            const columnKey = String(col.key);
                            const rawValue = getValue(row, columnKey);
                            let value = rawValue;

                            if (Array.isArray(value)) {
                              value = value
                                .map((item) => item?.name || String(item))
                                .join(", ");
                            }
                            if (
                              value === undefined ||
                              value === null ||
                              value === ""
                            ) {
                              value = "-";
                            }

                            const isWorkflowColumn =
                              workflowColumnKey === columnKey &&
                              Boolean(workflowApi);

                            const isEditable =
                              (col.editable ?? editable) === true &&
                              !isWorkflowColumn;
                            const isEditing =
                              editingCell?.rowId === rowId &&
                              editingCell?.column === columnKey;

                            const ruleMeta = getCellMeta(rowId, columnKey);
                            const ruleAction = ruleMeta?.action;
                            const ruleMessage = ruleMeta?.messages
                              ?.filter(Boolean)
                              .join(" • ");
                            const ruleClass = ruleAction
                              ? ` rg-rule-cell rg-rule-${ruleAction}`
                              : "";

                            const editableClass =
                              isEditable && !isEditing
                                ? " rg-cell-editable"
                                : "";

                            const editedClass =
                              auditEnabled && isCellEdited(rowId, columnKey)
                                ? " rg-cell-edited"
                                : "";

                            return (
                              <td
                                key={columnKey}
                                className={`px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm whitespace-normal sm:whitespace-nowrap break-words overflow-hidden text-ellipsis${ruleClass}${editedClass}${editableClass}${
                                  col.align === "center"
                                    ? " text-center"
                                    : col.align === "right"
                                      ? " text-right"
                                      : " text-left"
                                }`}
                                data-rule={ruleAction}
                                data-rule-count={
                                  ruleMeta?.matches?.length
                                    ? ruleMeta.matches.length
                                    : undefined
                                }
                                data-rule-message={ruleMessage || undefined}
                                data-edited={
                                  auditEnabled && isCellEdited(rowId, columnKey)
                                    ? "true"
                                    : undefined
                                }
                                onMouseEnter={(e) => {
                                  if (ruleMessage && ruleAction) {
                                    showRuleTooltip(e, ruleMessage, ruleAction);
                                  }
                                }}
                                onMouseLeave={hideRuleTooltip}
                                onDoubleClick={(e) => {
                                  if (!isEditable) return;
                                  e.stopPropagation();
                                  beginCellEdit(rowId, columnKey, rawValue);
                                }}
                              >
                                {isEditing ? (
                                  <input
                                    ref={editInputRef}
                                    className="rg-cell-edit-input"
                                    value={editingValue}
                                    onChange={(e) =>
                                      setEditingValue(e.target.value)
                                    }
                                    onBlur={() =>
                                      commitCellEdit(rowId, columnKey)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        commitCellEdit(rowId, columnKey);
                                      }
                                      if (e.key === "Escape") {
                                        e.preventDefault();
                                        cancelCellEdit();
                                      }
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                ) : (
                                  (() => {
                                    try {
                                      if (isWorkflowColumn && workflowApi) {
                                        const currentState =
                                          workflowApi.getState(row);
                                        const allowedTransitions =
                                          workflowApi.getAllowedTransitions(
                                            currentState,
                                          );
                                        const canEditState =
                                          workflowApi.allowTransitions &&
                                          currentState &&
                                          allowedTransitions.length > 0;
                                        const tone = resolveWorkflowTone(
                                          currentState,
                                        );
                                        const pillLabel =
                                          formatWorkflowState(currentState);
                                        if (!canEditState) {
                                          return (
                                            <span
                                              className="rg-status"
                                              data-status={tone}
                                            >
                                              {pillLabel}
                                            </span>
                                          );
                                        }

                                        return (
                                          <button
                                            type="button"
                                            className="rg-status rg-workflow-pill"
                                            data-status={tone}
                                            onClick={(event) => {
                                              event.stopPropagation();
                                              openWorkflowPopover(
                                                event,
                                                rowId,
                                                row,
                                                columnKey,
                                              );
                                            }}
                                            onDoubleClick={(event) => {
                                              event.stopPropagation();
                                              openWorkflowPopover(
                                                event,
                                                rowId,
                                                row,
                                                columnKey,
                                              );
                                            }}
                                            onMouseDown={(event) =>
                                              event.stopPropagation()
                                            }
                                            aria-label="Edit workflow state"
                                          >
                                            <span>{pillLabel}</span>
                                            <ChevronDown
                                              size={12}
                                              className="rg-workflow-caret"
                                            />
                                          </button>
                                        );
                                      }
                                      return col.render
                                        ? col.render(value, row)
                                        : value;
                                    } catch (e) {
                                      console.error("Render error:", e);
                                      return value || "-";
                                    }
                                  })()
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={
                          orderedColumns.length + (showRowHandle ? 1 : 0)
                        }
                        className="py-16 text-center"
                      >
                        <div className="flex flex-col items-center gap-3">
                          <SearchX
                            size={40}
                            strokeWidth={1.25}
                            className="text-grey-200"
                          />
                          <div>
                            <p className="text-sm font-medium text-grey-300">
                              No results found
                            </p>
                            <p className="text-xs text-grey-200 mt-1">
                              Try adjusting your search or filters
                            </p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {pagination && (
            <div className="bg-white border-t border-grey-100 px-3 sm:px-5 py-3 flex flex-col sm:flex-row sm:justify-end items-start sm:items-center gap-3 sm:gap-6">
              <div className="flex items-center gap-2">
                <span className="text-[11px] sm:text-xs text-grey-300 font-medium">
                  Rows per page
                </span>
                <RowsPerPageDropdown
                  value={rowsPerPage}
                  totalRows={searchedData.length}
                  storageKey={storageKey}
                  onChange={(val) => {
                    isUserAction.current = true;
                    setRowsPerPage(val);
                    setCurrentPage(1);
                  }}
                />
              </div>
              <div className="text-[11px] sm:text-xs text-grey-300 font-medium tabular-nums">
                {searchedData.length > 0
                  ? rowsPerPage === "all"
                    ? `All ${searchedData.length} results`
                    : `${(currentPage - 1) * rowsPerPage + 1}–${Math.min(
                        currentPage * rowsPerPage,
                        searchedData.length,
                      )} of ${searchedData.length}`
                  : "0 results"}
              </div>
              {rowsPerPage !== "all" && (
                <div className="flex items-center gap-1">
                  <PrimaryButton
                    disabled={currentPage === 1}
                    onClick={() => handlePageChange(1)}
                    className="!px-2 !py-1.5"
                    icon={<ChevronsLeft size={15} />}
                    text=""
                  />
                  <PrimaryButton
                    disabled={currentPage === 1}
                    onClick={() => handlePageChange((p) => p - 1)}
                    className="!px-2 !py-1.5"
                    icon={<ChevronLeft size={15} />}
                    text=""
                  />
                  <span className="text-[11px] sm:text-xs text-dark-200 font-medium px-2 tabular-nums">
                    {currentPage} / {Math.ceil(searchedData.length / rowsPerPage) || 1}
                  </span>
                  <PrimaryButton
                    disabled={currentPage * rowsPerPage >= searchedData.length}
                    onClick={() => handlePageChange((p) => p + 1)}
                    className="!px-2 !py-1.5"
                    icon={<ChevronRight size={15} />}
                    text=""
                  />
                  <PrimaryButton
                    disabled={currentPage * rowsPerPage >= searchedData.length}
                    onClick={() => {
                      const maxPage =
                        Math.ceil(searchedData.length / rowsPerPage) || 1;
                      handlePageChange(maxPage);
                    }}
                    className="!px-2 !py-1.5"
                    icon={<ChevronsRight size={15} />}
                    text=""
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {auditEnabled && showRecentEdits && (
          <div className="mt-4 rounded-xl border border-grey-100 bg-white-200 p-4">
            <div className="text-xs font-semibold text-grey-300 uppercase tracking-wider">
              Recent edits
            </div>
            {recentAuditLogs.length === 0 ? (
              <p className="text-xs text-grey-300 mt-2">
                No edits yet. Double-click an editable cell to record a change.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {recentAuditLogs.map((log, index) => (
                  <div
                    key={`${log.rowId}-${log.column}-${log.timestamp}-${index}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-grey-300"
                  >
                    <span className="text-dark-200">
                      {log.user ?? "unknown"} edited {log.column} on #{log.rowId}
                    </span>
                    <span className="text-grey-200">
                      {String(log.oldValue)} → {String(log.newValue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {/* Filter Popover — rendered via portal; wrapped in .rg-grid to keep scoped styles */}
        {openFilterCol &&
          createPortal(
            <div className={`rg-grid rg-theme-${theme}`}>
              <div
                ref={popoverRef}
                className="absolute z-[9999] bg-white shadow-xl border border-grey-100 rounded-xl p-4"
                style={{
                  top: `${popoverPosition.top}px`,
                  left: `${popoverPosition.left}px`,
                  minWidth: "200px",
                }}
              >
                <div className="mb-3 text-xs font-semibold text-grey-300 uppercase tracking-wider">
                  Filter by{" "}
                  {safeColumns.find((c) => String(c.key) === openFilterCol)
                    ?.label || openFilterCol}
                </div>
                <label className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white-200 cursor-pointer transition-colors mb-1">
                  <input
                    type="checkbox"
                    className="accent-primary-400 cursor-pointer w-3.5 h-3.5"
                    checked={
                      (activeFilters[openFilterCol] || []).length ===
                      getUniqueValues(openFilterCol).length
                    }
                    onChange={() =>
                      handleSelectAll(
                        openFilterCol,
                        getUniqueValues(openFilterCol),
                      )
                    }
                  />
                  <span className="text-sm font-medium text-dark-200">
                    Select all
                  </span>
                </label>
                <div className="h-px bg-grey-100 my-1.5" />
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {getUniqueValues(openFilterCol).map((value) => (
                    <label
                      key={value}
                      className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white-200 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        className="accent-primary-400 cursor-pointer w-3.5 h-3.5"
                        checked={(activeFilters[openFilterCol] || []).includes(
                          value,
                        )}
                        onChange={() => toggleFilterValue(openFilterCol, value)}
                      />
                      <span className="text-sm text-dark-200">{value}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )}
        {workflowPopover &&
          createPortal(
            <div className={`rg-grid rg-theme-${theme}`}>
              <div
                ref={workflowPopoverRef}
                className="rg-workflow-popover"
                style={{
                  top: `${workflowPopover.top}px`,
                  left: `${workflowPopover.left}px`,
                }}
                onMouseDown={(event) => event.stopPropagation()}
              >
                <div className="rg-workflow-popover-header">Workflow</div>
                <div className="rg-workflow-popover-current">
                  <span
                    className="rg-status"
                    data-status={resolveWorkflowTone(
                      workflowPopover.currentState,
                    )}
                  >
                    {formatWorkflowState(workflowPopover.currentState)}
                  </span>
                </div>
                <div className="rg-workflow-popover-label">Move to</div>
                <div className="space-y-1">
                  {workflowPopover.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="rg-workflow-option"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleWorkflowChange(
                          workflowPopover.rowId,
                          workflowPopover.row,
                          workflowPopover.column,
                          option,
                        );
                      }}
                    >
                      <span>{formatWorkflowState(option)}</span>
                      <span
                        className="rg-workflow-dot"
                        data-status={resolveWorkflowTone(option)}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )}
        {ruleTooltip &&
          createPortal(
            <div className={`rg-grid rg-theme-${theme}`}>
              <div
                className={`rg-rule-tooltip rg-rule-tooltip-${ruleTooltip.action}`}
                style={{
                  top: `${ruleTooltip.top}px`,
                  left: `${ruleTooltip.left}px`,
                }}
                role="tooltip"
                aria-live="polite"
              >
                {ruleTooltip.message}
              </div>
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
}

const AdvancedTable = React.forwardRef(AdvancedTableInner) as <T extends Record<
  string,
  any
>>(
  props: AdvancedTableProps<T> & { ref?: React.Ref<RGGridHandle> },
) => JSX.Element;

export default AdvancedTable;
