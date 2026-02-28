'use strict';

var React = require('react');
var lucideReact = require('lucide-react');
var clsx = require('clsx');
var tailwindMerge = require('tailwind-merge');
var jsxRuntime = require('react/jsx-runtime');
var reactDom = require('react-dom');

function _interopNamespace(e) {
  if (e && e.__esModule) return e;
  var n = Object.create(null);
  if (e) {
    Object.keys(e).forEach(function (k) {
      if (k !== 'default') {
        var d = Object.getOwnPropertyDescriptor(e, k);
        Object.defineProperty(n, k, d.get ? d : {
          enumerable: true,
          get: function () { return e[k]; }
        });
      }
    });
  }
  n.default = e;
  return Object.freeze(n);
}

var React__namespace = /*#__PURE__*/_interopNamespace(React);

var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __objRest = (source, exclude) => {
  var target = {};
  for (var prop in source)
    if (__hasOwnProp.call(source, prop) && exclude.indexOf(prop) < 0)
      target[prop] = source[prop];
  if (source != null && __getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(source)) {
      if (exclude.indexOf(prop) < 0 && __propIsEnum.call(source, prop))
        target[prop] = source[prop];
    }
  return target;
};
function cn(...inputs) {
  return tailwindMerge.twMerge(clsx.clsx(inputs));
}
var PrimaryButton = (_a) => {
  var _b = _a, {
    size = "large",
    isLoading = false,
    icon = null,
    iconPosition = "left",
    text = "Button",
    width = "auto",
    buttonClasses = "",
    onClick
  } = _b, props = __objRest(_b, [
    "size",
    "isLoading",
    "icon",
    "iconPosition",
    "text",
    "width",
    "buttonClasses",
    "onClick"
  ]);
  const [isClicked, setIsClicked] = React__namespace.default.useState(false);
  const sizeClasses = {
    small: "px-3 py-1 text-sm leading-5",
    medium: "px-5 py-2 text-base leading-6",
    large: "px-7 py-3 text-lg leading-7"
  };
  const widthClass = width === "auto" ? "w-auto" : `w-[${width}]`;
  const loadingClasses = isLoading ? "opacity-50 cursor-not-allowed" : "hover:bg-primary-500";
  const handleClick = async (e) => {
    if (isClicked || isLoading) return;
    setIsClicked(true);
    try {
      await Promise.resolve(onClick == null ? void 0 : onClick(e));
    } finally {
      setTimeout(() => setIsClicked(false), 500);
    }
  };
  return /* @__PURE__ */ jsxRuntime.jsx(
    "button",
    __spreadProps(__spreadValues({
      className: `bg-primary-400 text-white-100 font-medium rounded-lg ${sizeClasses[size]} ${widthClass} ${loadingClasses} flex items-center justify-center disabled:bg-white-200 disabled:text-grey-200 disabled:cursor-not-allowed transition-colors ${buttonClasses}`,
      disabled: isLoading || props.disabled || isClicked,
      onClick: handleClick
    }, props), {
      children: isLoading ? /* @__PURE__ */ jsxRuntime.jsx("span", { className: "animate-pulse min-w-14", children: "\u2022\u2022\u2022" }) : /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
        icon && iconPosition === "left" && /* @__PURE__ */ jsxRuntime.jsx("span", { className: cn(!text || text === "" ? "" : "mr-2"), children: icon }),
        text,
        icon && iconPosition === "right" && /* @__PURE__ */ jsxRuntime.jsx("span", { className: cn(!text || text === "" ? "" : "ml-2"), children: icon })
      ] })
    })
  );
};
var primaryButton_default = PrimaryButton;
var TickIcon = ({
  height = "20",
  width = "20",
  color = "#08A349",
  className = ""
}) => /* @__PURE__ */ jsxRuntime.jsx(
  "svg",
  {
    xmlns: "http://www.w3.org/2000/svg",
    width,
    height,
    fill: "none",
    className,
    viewBox: "0 0 20 20",
    children: /* @__PURE__ */ jsxRuntime.jsx(
      "path",
      {
        stroke: color,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: 1.5,
        d: "m6.6 10 2.264 2.264L13.4 7.736M10 18c4.4 0 8-3.6 8-8s-3.6-8-8-8-8 3.6-8 8 3.6 8 8 8Z"
      }
    )
  }
);
var tick_default = TickIcon;
var WarningIcon = ({
  height = "20",
  width = "20",
  color = "#F55D5D",
  className = ""
}) => /* @__PURE__ */ jsxRuntime.jsx(
  "svg",
  {
    xmlns: "http://www.w3.org/2000/svg",
    width,
    height,
    fill: "none",
    className,
    viewBox: "0 0 20 20",
    children: /* @__PURE__ */ jsxRuntime.jsx(
      "path",
      {
        stroke: color,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: 1.5,
        d: "M10 7.445v4.25m-.004 2.549h.008M10 17.99H4.849c-2.95 0-4.183-2.107-2.754-4.682l2.652-4.776 2.5-4.487c1.513-2.728 3.995-2.728 5.508 0l5.152 9.271c1.428 2.575.187 4.683-2.755 4.683h-5.151v-.009Z"
      }
    )
  }
);
var warning_default = WarningIcon;
var Input = React__namespace.forwardRef(
  (_a, ref) => {
    var _b = _a, { className, type, correct, containerClass, errorMsg } = _b, props = __objRest(_b, ["className", "type", "correct", "containerClass", "errorMsg"]);
    return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
      /* @__PURE__ */ jsxRuntime.jsxs("div", { className: cn("relative", containerClass), children: [
        /* @__PURE__ */ jsxRuntime.jsx(
          "input",
          __spreadValues({
            type,
            className: cn(
              "flex h-11 w-full rounded-lg border bg-white-100 border-grey-100 hover:border-grey-200   px-3 py-2 text-base  file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground  focus-visible:outline-none focus-visible:border-primary-400 disabled:cursor-not-allowed   font-medium leading-[1.6rem] placeholder:text-grey-200 text-dark-300",
              className,
              errorMsg ? " !border-red-200" : ""
            ),
            ref
          }, props)
        ),
        errorMsg ? /* @__PURE__ */ jsxRuntime.jsx(warning_default, { className: "h-5 w-5 absolute right-3 top-[50%] transform -translate-y-1/2" }) : correct ? /* @__PURE__ */ jsxRuntime.jsx(tick_default, { className: "h-5 w-5 absolute right-3 top-[50%] transform -translate-y-1/2" }) : /* @__PURE__ */ jsxRuntime.jsx(jsxRuntime.Fragment, {})
      ] }),
      errorMsg ? /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-xs font-semibold leading-5 text-left text-red-200", children: errorMsg }) : ""
    ] });
  }
);
Input.displayName = "Input";
var DEFAULT_STORAGE_KEY = "table_rows_per_page";
function RowsPerPageDropdown({
  value,
  options = [10, 50, 100, 200, 500, "all"],
  onChange,
  totalRows,
  storageKey = DEFAULT_STORAGE_KEY
}) {
  const [open, setOpen] = React.useState(false);
  const [position, setPosition] = React.useState({
    top: 0,
    left: 0,
    placeAbove: false
  });
  const buttonRef = React.useRef(null);
  const dropdownRef = React.useRef(null);
  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (buttonRef.current && !buttonRef.current.contains(event.target) && dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const toggleDropdown = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const dropdownHeight = options.length * 32 + 8;
      const spaceBelow = window.innerHeight - rect.bottom;
      const placeAbove = spaceBelow < dropdownHeight;
      setPosition({
        top: placeAbove ? rect.top - dropdownHeight - 4 + window.scrollY : rect.bottom + 4 + window.scrollY,
        left: rect.left + window.scrollX,
        placeAbove
      });
    }
    setOpen((prev) => !prev);
  };
  const handleChange = (size) => {
    try {
      localStorage.setItem(storageKey, String(size));
    } catch (error) {
      console.error("Failed to save rows per page to localStorage:", error);
    }
    onChange(size);
    setOpen(false);
  };
  const displayValue = value === "all" ? totalRows ? `All` : "All" : value;
  return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
    /* @__PURE__ */ jsxRuntime.jsxs(
      "button",
      {
        ref: buttonRef,
        onClick: toggleDropdown,
        className: "flex items-center justify-between gap-1 min-w-[52px] border border-grey-100 rounded-lg px-2.5 py-1 text-xs font-medium text-dark-200 bg-white hover:border-grey-200 hover:bg-white-150 transition-colors focus:outline-none",
        children: [
          displayValue,
          /* @__PURE__ */ jsxRuntime.jsx(
            lucideReact.ChevronDown,
            {
              size: 13,
              className: `text-grey-300 transition-transform duration-150 ${open ? "rotate-180" : ""}`
            }
          )
        ]
      }
    ),
    open && reactDom.createPortal(
      /* @__PURE__ */ jsxRuntime.jsx("div", { className: "rg-grid", children: /* @__PURE__ */ jsxRuntime.jsx(
        "div",
        {
          ref: dropdownRef,
          className: "absolute z-[9999] bg-white border border-grey-100 rounded-xl shadow-xl overflow-hidden py-1",
          style: {
            top: `${position.top}px`,
            left: `${position.left}px`,
            minWidth: "72px"
          },
          children: options.map((size) => /* @__PURE__ */ jsxRuntime.jsx(
            "div",
            {
              onClick: () => handleChange(size),
              className: `px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${value === size ? "bg-primary-100 text-primary-500" : "text-dark-200 hover:bg-white-200"}`,
              children: size === "all" ? "All" : size
            },
            size
          ))
        }
      ) }),
      document.body
    )
  ] });
}
function DarkLightModeSwitch({
  storageKey = "rg-theme",
  onChange
} = {}) {
  const [theme, setTheme] = React.useState("light");
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      const initial = stored === "light" || stored === "dark" ? stored : systemDark ? "dark" : "light";
      setTheme(initial);
      document.documentElement.classList.toggle("dark", initial === "dark");
    } catch (e) {
    }
  }, [storageKey]);
  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch (e) {
    }
    document.documentElement.classList.toggle("dark", next === "dark");
    onChange == null ? void 0 : onChange(next);
  };
  return (
    /* 
      The wrapper carries the .rg-grid class so that all the scoped
      CSS tokens and .rg-theme-switch styles apply even when this
      component is used outside of AdvancedTable.
      `display: contents` makes the wrapper invisible to layout — it
      is as if the <button> were a direct child of the parent.
    */
    /* @__PURE__ */ jsxRuntime.jsx("div", { className: `rg-grid rg-theme-${theme}`, style: { display: "contents" }, children: /* @__PURE__ */ jsxRuntime.jsxs(
      "button",
      {
        type: "button",
        role: "switch",
        "aria-checked": theme === "dark",
        className: "rg-theme-switch",
        onClick: toggleTheme,
        "aria-label": "Toggle dark mode",
        title: `Switch to ${theme === "dark" ? "light" : "dark"} mode`,
        children: [
          /* @__PURE__ */ jsxRuntime.jsx(lucideReact.Sun, { size: 13, "aria-hidden": "true" }),
          /* @__PURE__ */ jsxRuntime.jsx("span", { className: "rg-switch-track", children: /* @__PURE__ */ jsxRuntime.jsx("span", { className: "rg-switch-thumb" }) }),
          /* @__PURE__ */ jsxRuntime.jsx(lucideReact.Moon, { size: 13, "aria-hidden": "true" })
        ]
      }
    ) })
  );
}
var DEFAULT_STORAGE_KEY2 = "table_rows_per_page";
var getValue = (obj, key) => {
  if (!obj || !key) return void 0;
  return key.split(".").reduce((acc, part) => {
    if (acc && typeof acc === "object" && part in acc) {
      return acc[part];
    }
    return void 0;
  }, obj);
};
var flattenRow = (row) => Object.entries(row).map(
  ([_, v]) => typeof v === "object" && v !== null ? flattenRow(v) : String(v || "")
).join(" ");
var getStoredRowsPerPage = (storageKey, defaultValue) => {
  if (typeof window === "undefined") return defaultValue;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === "all") return "all";
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  } catch (e) {
  }
  return defaultValue;
};
var getUrlParams = () => {
  if (typeof window === "undefined") return { page: null, pageSize: null };
  const params = new URLSearchParams(window.location.search);
  const page = params.get("page");
  const pageSize = params.get("pageSize");
  return {
    page: page ? parseInt(page, 10) : null,
    pageSize: pageSize ? parseInt(pageSize, 10) : null
  };
};
function AdvancedTable({
  data = [],
  columns = [],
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
  storageKey = DEFAULT_STORAGE_KEY2,
  showThemeSwitch = true
}) {
  var _a;
  const [theme, setTheme] = React.useState("light");
  React.useEffect(() => {
    if (!showThemeSwitch) {
      try {
        const isDark = document.documentElement.classList.contains("dark");
        setTheme(isDark ? "dark" : "light");
      } catch (e) {
      }
      return;
    }
    try {
      const stored = localStorage.getItem("rg-theme");
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      const initial = stored === "light" || stored === "dark" ? stored : systemDark ? "dark" : "light";
      setTheme(initial);
      document.documentElement.classList.toggle("dark", initial === "dark");
    } catch (e) {
    }
  }, [showThemeSwitch]);
  const [isRouterReady, setIsRouterReady] = React.useState(false);
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeData = Array.isArray(data) ? data : [];
  const [tableData, setTableData] = React.useState(safeData);
  const resolvedMaxBodyHeight = typeof maxBodyHeight === "number" ? `${maxBodyHeight}px` : maxBodyHeight || "min(720px, calc(100svh - 220px))";
  const [sortConfig, setSortConfig] = React.useState({
    key: "",
    direction: "asc"
  });
  const [columnWidths, setColumnWidths] = React.useState({});
  const [originalColumnWidths, setOriginalColumnWidths] = React.useState({});
  const [columnOrder, setColumnOrder] = React.useState([]);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [rowsPerPage, setRowsPerPage] = React.useState(
    defaultPageSize
  );
  const [searchTerm, setSearchTerm] = React.useState("");
  const containerRef = React.useRef(null);
  const tableRef = React.useRef(null);
  const isInitialMount = React.useRef(true);
  const isUserAction = React.useRef(false);
  const draggedColumn = React.useRef(null);
  const dragOverColumn = React.useRef(null);
  const isDragging = React.useRef(false);
  const draggedRowId = React.useRef(null);
  const isRowDragging = React.useRef(false);
  const [dragOverRowId, setDragOverRowId] = React.useState(null);
  const [draggingRowId, setDraggingRowId] = React.useState(null);
  const rowIdMapRef = React.useRef(/* @__PURE__ */ new WeakMap());
  const rowIdCounter = React.useRef(0);
  const rowRefs = React.useRef(/* @__PURE__ */ new Map());
  const flipPositionsRef = React.useRef(null);
  const lastReorderTargetRef = React.useRef(null);
  const [activeFilters, setActiveFilters] = React.useState(
    {}
  );
  const [openFilterCol, setOpenFilterCol] = React.useState(null);
  const popoverRef = React.useRef(null);
  const [popoverPosition, setPopoverPosition] = React.useState({
    top: 0,
    left: 0
  });
  const storedRowsPerPageRef = React.useRef(defaultPageSize);
  React.useEffect(() => {
    setTableData(safeData);
  }, [safeData]);
  const rowObjectIndexMap = React.useMemo(() => {
    const map = /* @__PURE__ */ new WeakMap();
    tableData.forEach((row, idx) => {
      if (row && typeof row === "object") {
        map.set(row, idx);
      }
    });
    return map;
  }, [tableData]);
  const captureRowPositions = () => {
    const positions = /* @__PURE__ */ new Map();
    rowRefs.current.forEach((rowEl, id) => {
      positions.set(id, rowEl.getBoundingClientRect().top);
    });
    return positions;
  };
  React.useEffect(() => {
    if (!flipPositionsRef.current) return;
    const previousPositions = flipPositionsRef.current;
    flipPositionsRef.current = null;
    const animatedRows = [];
    rowRefs.current.forEach((rowEl, id) => {
      const prevTop = previousPositions.get(id);
      if (prevTop === void 0) return;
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
  const resolveRowId = React.useCallback(
    (row, index) => {
      var _a2;
      const resolved = getRowId == null ? void 0 : getRowId(row, index);
      if (resolved !== void 0 && resolved !== null) {
        return String(resolved);
      }
      if (row && typeof row === "object") {
        const candidate = (_a2 = row == null ? void 0 : row.id) != null ? _a2 : row == null ? void 0 : row.key;
        if (candidate !== void 0 && candidate !== null) {
          return String(candidate);
        }
        const existing = rowIdMapRef.current.get(row);
        if (existing) return existing;
        const generated = `row-${rowIdCounter.current++}`;
        rowIdMapRef.current.set(row, generated);
        return generated;
      }
      if (row !== void 0 && row !== null) {
        return String(row);
      }
      return String(index);
    },
    [getRowId]
  );
  React.useEffect(() => {
    const stored = getStoredRowsPerPage(storageKey, defaultPageSize);
    storedRowsPerPageRef.current = stored;
    const urlParams = getUrlParams();
    const initialPage = urlParams.page && urlParams.page > 0 ? urlParams.page : 1;
    const initialPageSize = urlParams.pageSize && urlParams.pageSize > 0 ? urlParams.pageSize : stored;
    setCurrentPage(initialPage);
    setRowsPerPage(initialPageSize);
    setIsRouterReady(true);
  }, [storageKey, defaultPageSize]);
  React.useEffect(() => {
    if (!isRouterReady) return;
    const handlePopState = () => {
      const urlParams = getUrlParams();
      const newPage = urlParams.page && urlParams.page > 0 ? urlParams.page : 1;
      const newPageSize = urlParams.pageSize && urlParams.pageSize > 0 ? urlParams.pageSize : storedRowsPerPageRef.current;
      if (newPage !== currentPage) setCurrentPage(newPage);
      if (newPageSize !== rowsPerPage) setRowsPerPage(newPageSize);
    };
    if (isInitialMount.current) {
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : ""
      );
      const urlPage = params.get("page") ? parseInt(params.get("page"), 10) : null;
      const urlPageSize = params.get("pageSize") ? parseInt(params.get("pageSize"), 10) : null;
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
  React.useEffect(() => {
    if (!isRouterReady || isInitialMount.current || loading || !isUserAction.current) {
      isInitialMount.current = false;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const targetPage = String(currentPage);
    const targetPageSize = rowsPerPage !== "all" ? String(rowsPerPage) : null;
    const pageMatches = params.get("page") === targetPage;
    const pageSizeMatches = rowsPerPage === "all" ? !params.get("pageSize") : params.get("pageSize") === targetPageSize;
    if (pageMatches && pageSizeMatches) {
      isUserAction.current = false;
      return;
    }
    if (rowsPerPage !== "all") {
      params.set("page", targetPage);
      params.set("pageSize", targetPageSize);
    } else {
      params.delete("page");
      params.delete("pageSize");
    }
    const newUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : "") + window.location.hash;
    window.history.replaceState(window.history.state, "", newUrl);
    isUserAction.current = false;
  }, [currentPage, rowsPerPage, isRouterReady, loading]);
  const handleRowClick = (row, index) => {
    if (isRowDragging.current) return;
    if (handleRowClicked) {
      handleRowClicked(row, index, null);
    }
  };
  React.useEffect(() => {
    if (safeColumns.length === 0 || !containerRef.current) return;
    const containerWidth = containerRef.current.offsetWidth;
    const fixedWidthTotal = safeColumns.reduce(
      (sum, col) => sum + (col.width || 0),
      0
    );
    const flexibleColumns = safeColumns.filter((col) => !col.width);
    const flexibleWidth = flexibleColumns.length > 0 ? (containerWidth - fixedWidthTotal) / flexibleColumns.length : 0;
    const initialWidths = {};
    safeColumns.forEach((col) => {
      const min = col.minWidth || 80;
      initialWidths[String(col.key)] = Math.max(
        col.width || flexibleWidth || 150,
        min
      );
    });
    setColumnWidths(initialWidths);
    setOriginalColumnWidths(initialWidths);
    setColumnOrder(safeColumns.map((col) => String(col.key)));
  }, [safeColumns]);
  const orderedColumns = columnOrder.length > 0 ? columnOrder.map((key) => safeColumns.find((col) => String(col.key) === key)).filter(Boolean) : safeColumns;
  const handleSort = (colKey) => {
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
  const sortedData = sortConfig.key ? [...tableData].sort((a, b) => {
    var _a2, _b;
    const valA = (_a2 = getValue(a, sortConfig.key)) != null ? _a2 : "";
    const valB = (_b = getValue(b, sortConfig.key)) != null ? _b : "";
    return String(valA).localeCompare(String(valB), void 0, {
      numeric: true
    }) * (sortConfig.direction === "asc" ? 1 : -1);
  }) : [...tableData];
  const filteredData = sortedData.filter(
    (row) => Object.keys(activeFilters).every((filterKey) => {
      const selectedValues = activeFilters[filterKey];
      if (!(selectedValues == null ? void 0 : selectedValues.length)) return true;
      const rowValue = getValue(row, filterKey);
      if (Array.isArray(rowValue)) {
        return rowValue.some(
          (item) => selectedValues.includes((item == null ? void 0 : item.name) || item)
        );
      }
      return selectedValues.includes(String(rowValue));
    })
  );
  const searchedData = filteredData.filter(
    (row) => flattenRow(row).toLowerCase().includes(searchTerm.toLowerCase())
  );
  React.useEffect(() => {
    if (rowsPerPage === "all" || loading || searchedData.length === 0) return;
    const maxPage = Math.ceil(searchedData.length / rowsPerPage) || 1;
    if (currentPage > maxPage) {
      isUserAction.current = false;
      setCurrentPage(maxPage);
    }
  }, [searchedData, rowsPerPage, currentPage, loading]);
  const startIndex = (currentPage - 1) * (rowsPerPage === "all" ? searchedData.length : rowsPerPage);
  const effectiveRowsPerPage = rowsPerPage === "all" ? searchedData.length : rowsPerPage;
  const paginatedData = pagination ? searchedData.slice(startIndex, startIndex + effectiveRowsPerPage) : searchedData;
  const handleResize = (colKey, e, minWidth = 80, maxWidth = 500) => {
    if (!resizable) return;
    const startX = e.clientX;
    const currentWidth = columnWidths[colKey];
    const handleMouseMove = (moveEvent) => {
      const deltaWidth = moveEvent.clientX - startX;
      const newWidth = Math.min(
        Math.max(currentWidth + deltaWidth, minWidth),
        maxWidth
      );
      setColumnWidths((prev) => __spreadProps(__spreadValues({}, prev), { [colKey]: newWidth }));
    };
    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };
  const handleResizeDoubleClick = (colKey) => {
    if (!resizable) return;
    setColumnWidths((prev) => __spreadProps(__spreadValues({}, prev), {
      [colKey]: originalColumnWidths[colKey]
    }));
  };
  const handleDragStart = (e, colKey) => {
    const target = e.target;
    if (target.hasAttribute("data-resize-handle") || target.closest("[data-resize-handle]") || target.hasAttribute("data-filter-icon") || target.closest("[data-filter-icon]")) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    draggedColumn.current = colKey;
    isDragging.current = true;
    e.dataTransfer.effectAllowed = "move";
    const headerElement = e.currentTarget;
    headerElement.style.opacity = "0.5";
  };
  const handleDragOver = (e, colKey) => {
    e.preventDefault();
    if (!isDragging.current) return;
    dragOverColumn.current = colKey;
  };
  const handleDrop = (e, targetColKey) => {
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
    newOrder.splice(draggedIdx, 1);
    newOrder.splice(targetIdx, 0, draggedColumn.current);
    setColumnOrder(newOrder);
    draggedColumn.current = null;
    dragOverColumn.current = null;
    isDragging.current = false;
  };
  const handleDragEnd = (e) => {
    const headerElement = e.currentTarget;
    headerElement.style.opacity = "1";
    setTimeout(() => {
      draggedColumn.current = null;
      dragOverColumn.current = null;
      isDragging.current = false;
    }, 150);
  };
  const toggleFilterValue = (filterKey, value) => {
    setActiveFilters((prev) => {
      const selected = prev[filterKey] || [];
      return __spreadProps(__spreadValues({}, prev), {
        [filterKey]: selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]
      });
    });
  };
  const handleSelectAll = (colKey, options) => {
    const allSelected = (activeFilters[colKey] || []).length === options.length;
    setActiveFilters((prev) => __spreadProps(__spreadValues({}, prev), {
      [colKey]: allSelected ? [] : options
    }));
  };
  const getUniqueValues = (colKey) => {
    if (!tableData.length) return [];
    const values = tableData.flatMap((row) => {
      const value = getValue(row, colKey);
      if (Array.isArray(value)) return value.map((v) => (v == null ? void 0 : v.name) || String(v));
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
  const handleRowDragStart = (e, rowId) => {
    if (!canReorderRows) return;
    const target = e.target;
    if (target.closest(
      "button, a, input, select, textarea, [data-row-no-drag]"
    ) && !target.closest("[data-row-drag-handle]")) {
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
    } catch (e2) {
    }
  };
  const handleRowDragOver = (e, rowId) => {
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
      const idToIndex = /* @__PURE__ */ new Map();
      prev.forEach((row, idx) => {
        idToIndex.set(resolveRowId(row, idx), idx);
      });
      const fromIndex = idToIndex.get(sourceRowId);
      const toIndex = idToIndex.get(rowId);
      if (fromIndex === void 0 || toIndex === void 0 || fromIndex === toIndex) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };
  const handleRowDrop = (e, targetRowId) => {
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
      const idToIndex = /* @__PURE__ */ new Map();
      prev.forEach((row, idx) => {
        idToIndex.set(resolveRowId(row, idx), idx);
      });
      const fromIndex = idToIndex.get(sourceRowId);
      const toIndex = idToIndex.get(targetRowId);
      if (fromIndex === void 0 || toIndex === void 0 || fromIndex === toIndex) {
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
  const handleFilterIconClick = (e, colKey) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
    const popoverWidth = 220;
    const gutter = 12;
    const rawLeft = rect.left + window.scrollX;
    const maxLeft = window.scrollX + viewportWidth - popoverWidth - gutter;
    const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));
    setPopoverPosition({
      top: rect.bottom + window.scrollY + 4,
      left: clampedLeft
    });
    setOpenFilterCol(openFilterCol === colKey ? null : colKey);
  };
  const removeChip = (colKey, value) => {
    setActiveFilters((prev) => __spreadProps(__spreadValues({}, prev), {
      [colKey]: prev[colKey].filter((v) => v !== value)
    }));
  };
  const clearAllFilters = () => {
    setActiveFilters({});
    isUserAction.current = true;
    setCurrentPage(1);
  };
  const handlePageChange = (newPage) => {
    isUserAction.current = true;
    setCurrentPage(newPage);
  };
  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setOpenFilterCol(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  React.useEffect(() => {
    const handleGlobalDrop = (e) => {
      e.preventDefault();
      if (!tableRef.current || !draggedColumn.current || !isDragging.current) {
        return;
      }
      const tableRect = tableRef.current.getBoundingClientRect();
      const dropX = e.clientX;
      const dropY = e.clientY;
      const padding = 50;
      const isOutside = dropX < tableRect.left - padding || dropX > tableRect.right + padding || dropY < tableRect.top - padding || dropY > tableRect.bottom + padding;
      if (isOutside) {
        const columnToRemove = draggedColumn.current;
        setColumnOrder((prevOrder) => {
          const newOrder = prevOrder.filter((key) => key !== columnToRemove);
          return newOrder;
        });
        draggedColumn.current = null;
        dragOverColumn.current = null;
        isDragging.current = false;
      }
    };
    const handleGlobalDragOver = (e) => {
      if (isDragging.current) {
        e.preventDefault();
      }
    };
    document.addEventListener("drop", handleGlobalDrop, true);
    document.addEventListener("dragover", handleGlobalDragOver, true);
    return () => {
      document.removeEventListener("drop", handleGlobalDrop, true);
      document.removeEventListener("dragover", handleGlobalDragOver, true);
    };
  }, []);
  return /* @__PURE__ */ jsxRuntime.jsx(
    "div",
    {
      className: `rg-grid overflow-x-hidden${showThemeSwitch ? ` rg-theme-${theme}` : ""}`,
      children: /* @__PURE__ */ jsxRuntime.jsxs("div", { ref: containerRef, className: "w-full relative", children: [
        /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-2 sm:gap-3 mt-4", children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-wrap items-center gap-2 sm:gap-3 w-full", children: [
          /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "relative flex-1 min-w-[200px] w-full sm:max-w-sm", children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              lucideReact.Search,
              {
                size: 15,
                className: "absolute left-3 top-1/2 -translate-y-1/2 text-grey-300 pointer-events-none"
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx(
              Input,
              {
                placeholder: "Search\u2026",
                className: "pl-9 bg-white rounded-lg border border-grey-100 py-2 text-xs sm:text-sm outline-none transition-colors hover:border-grey-200 focus:border-primary-400",
                onChange: (e) => {
                  setSearchTerm(e.target.value);
                  isUserAction.current = true;
                  setCurrentPage(1);
                }
              }
            )
          ] }),
          searchRightSideElement,
          showThemeSwitch && /* @__PURE__ */ jsxRuntime.jsx(DarkLightModeSwitch, { onChange: setTheme })
        ] }) }),
        Object.entries(activeFilters).some(
          ([_, values]) => values.length > 0
        ) && /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-wrap gap-2 mb-3 items-center", children: [
          Object.entries(activeFilters).map(
            ([colKey, values]) => values.map((val) => {
              var _a2;
              return /* @__PURE__ */ jsxRuntime.jsxs(
                "span",
                {
                  className: "inline-flex items-center gap-1.5 bg-primary-100 text-primary-600 border border-primary-200 px-2.5 py-0.5 rounded-full text-xs font-medium",
                  children: [
                    /* @__PURE__ */ jsxRuntime.jsxs("span", { children: [
                      ((_a2 = safeColumns.find((c) => String(c.key) === colKey)) == null ? void 0 : _a2.label) || colKey,
                      ": ",
                      val
                    ] }),
                    /* @__PURE__ */ jsxRuntime.jsx(
                      "button",
                      {
                        "aria-label": `Remove filter ${val}`,
                        className: "rounded-full hover:bg-primary-200 transition-colors p-0.5 cursor-pointer",
                        onClick: () => removeChip(colKey, val),
                        children: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.X, { size: 11 })
                      }
                    )
                  ]
                },
                `${colKey}-${val}`
              );
            })
          ),
          /* @__PURE__ */ jsxRuntime.jsx(
            "button",
            {
              onClick: clearAllFilters,
              className: "text-xs text-grey-300 hover:text-dark-300 font-medium transition-colors underline underline-offset-2 ml-1",
              children: "Clear all"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "rounded-xl border border-grey-100 shadow-sm overflow-hidden bg-[var(--rg-bg-surface)]", children: [
          /* @__PURE__ */ jsxRuntime.jsx(
            "div",
            {
              ref: tableRef,
              className: "w-full relative overflow-y-auto overflow-x-hidden overscroll-contain bg-[var(--rg-bg-surface)]",
              style: {
                maxHeight: resolvedMaxBodyHeight,
                WebkitOverflowScrolling: "touch",
                touchAction: "pan-y"
              },
              children: /* @__PURE__ */ jsxRuntime.jsx(
                "div",
                {
                  className: "w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x",
                  style: { WebkitOverflowScrolling: "touch" },
                  children: /* @__PURE__ */ jsxRuntime.jsxs("table", { className: "table-fixed min-w-full w-max sm:w-full", children: [
                    /* @__PURE__ */ jsxRuntime.jsxs("colgroup", { children: [
                      showRowHandle && /* @__PURE__ */ jsxRuntime.jsx(
                        "col",
                        {
                          style: {
                            width: `${rowHandleWidth}px`,
                            minWidth: `${rowHandleWidth}px`
                          }
                        }
                      ),
                      orderedColumns.map((col, idx) => {
                        const baseWidth = columnWidths[col.key];
                        if (idx === orderedColumns.length - 1) {
                          return /* @__PURE__ */ jsxRuntime.jsx(
                            "col",
                            {
                              style: {
                                width: "auto",
                                minWidth: `${col.minWidth || 80}px`
                              }
                            },
                            String(col.key)
                          );
                        }
                        return /* @__PURE__ */ jsxRuntime.jsx(
                          "col",
                          {
                            style: {
                              width: `${baseWidth}px`,
                              minWidth: `${col.minWidth || 80}px`
                            }
                          },
                          String(col.key)
                        );
                      })
                    ] }),
                    /* @__PURE__ */ jsxRuntime.jsx("thead", { className: "sticky top-0 z-20", children: /* @__PURE__ */ jsxRuntime.jsxs("tr", { className: "bg-white-200 text-left border-b border-grey-100", children: [
                      showRowHandle && /* @__PURE__ */ jsxRuntime.jsxs(
                        "th",
                        {
                          className: "px-2 sm:px-3 py-2.5 sm:py-3 text-center text-grey-300",
                          "aria-label": "Reorder",
                          children: [
                            /* @__PURE__ */ jsxRuntime.jsx(
                              lucideReact.GripVertical,
                              {
                                size: 14,
                                className: "inline-block text-[var(--rg-text-subtle)]"
                              }
                            ),
                            /* @__PURE__ */ jsxRuntime.jsx("span", { className: "sr-only", children: "Reorder" })
                          ]
                        }
                      ),
                      orderedColumns.map((col) => /* @__PURE__ */ jsxRuntime.jsxs(
                        "th",
                        {
                          className: `relative whitespace-nowrap overflow-hidden ${dragOverColumn.current === String(col.key) && isDragging.current ? "bg-primary-100" : ""}`,
                          style: {
                            minWidth: `${col.minWidth || 80}px`,
                            maxWidth: `${col.maxWidth || 500}px`
                          },
                          draggable: true,
                          onDragStart: (e) => handleDragStart(e, String(col.key)),
                          onDragOver: (e) => handleDragOver(e, String(col.key)),
                          onDrop: (e) => handleDrop(e, String(col.key)),
                          onDragEnd: handleDragEnd,
                          children: [
                            /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "group flex justify-between items-center px-3 sm:px-4 py-2.5 sm:py-3 cursor-move", children: [
                              /* @__PURE__ */ jsxRuntime.jsxs(
                                "div",
                                {
                                  className: `flex items-center gap-1.5 truncate flex-1 min-w-0 ${col.sortable !== false ? "cursor-pointer select-none" : ""} ${col.align === "center" ? "justify-center" : col.align === "right" ? "justify-end" : ""}`,
                                  onClick: (e) => {
                                    e.stopPropagation();
                                    if (col.sortable !== false) {
                                      handleSort(String(col.key));
                                    }
                                  },
                                  children: [
                                    /* @__PURE__ */ jsxRuntime.jsx("span", { className: "truncate text-[11px] sm:text-xs font-semibold text-grey-300 uppercase tracking-wider", children: col.label }),
                                    sortable && col.sortable !== false ? sortConfig.key === String(col.key) ? sortConfig.direction === "asc" ? /* @__PURE__ */ jsxRuntime.jsx(
                                      lucideReact.ArrowUp,
                                      {
                                        size: 13,
                                        className: "text-primary-400 flex-shrink-0"
                                      }
                                    ) : /* @__PURE__ */ jsxRuntime.jsx(
                                      lucideReact.ArrowDown,
                                      {
                                        size: 13,
                                        className: "text-primary-400 flex-shrink-0"
                                      }
                                    ) : /* @__PURE__ */ jsxRuntime.jsx(
                                      lucideReact.ArrowUp,
                                      {
                                        size: 13,
                                        className: "text-grey-200 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                                      }
                                    ) : null
                                  ]
                                }
                              ),
                              col.showFilter && /* @__PURE__ */ jsxRuntime.jsx(
                                "div",
                                {
                                  "data-filter-icon": true,
                                  className: "flex-shrink-0 mr-4 sm:mr-5 ml-1",
                                  onClick: (e) => e.stopPropagation(),
                                  children: /* @__PURE__ */ jsxRuntime.jsx(
                                    lucideReact.ListFilter,
                                    {
                                      size: 14,
                                      className: `cursor-pointer transition-colors ${(activeFilters[String(col.key)] || []).length > 0 ? "text-primary-400" : "text-grey-300 hover:text-dark-300"}`,
                                      onClick: (e) => {
                                        e.stopPropagation();
                                        handleFilterIconClick(e, String(col.key));
                                      }
                                    }
                                  )
                                }
                              )
                            ] }),
                            col.resizable !== false && /* @__PURE__ */ jsxRuntime.jsx(
                              "div",
                              {
                                "data-resize-handle": true,
                                className: "absolute top-0 right-0 h-full w-4 flex items-center justify-center cursor-col-resize z-10 hover:bg-grey-100 transition-colors",
                                onMouseDown: (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleResize(
                                    String(col.key),
                                    e,
                                    col.minWidth || 80,
                                    col.maxWidth || 500
                                  );
                                },
                                onDoubleClick: (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleResizeDoubleClick(String(col.key));
                                },
                                onClick: (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                },
                                onDragStart: (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                },
                                title: "Drag to resize \xB7 double-click to reset",
                                draggable: false,
                                children: /* @__PURE__ */ jsxRuntime.jsx(
                                  lucideReact.Tally1,
                                  {
                                    size: 16,
                                    className: "text-grey-200 pointer-events-none"
                                  }
                                )
                              }
                            )
                          ]
                        },
                        String(col.key)
                      ))
                    ] }) }),
                    /* @__PURE__ */ jsxRuntime.jsx("tbody", { className: "divide-y divide-grey-100", children: loading ? [...Array(effectiveRowsPerPage)].map((_, i) => /* @__PURE__ */ jsxRuntime.jsxs("tr", { className: "animate-pulse", children: [
                      showRowHandle && /* @__PURE__ */ jsxRuntime.jsx("td", { className: "px-2 sm:px-3 py-2.5 sm:py-3.5", children: /* @__PURE__ */ jsxRuntime.jsx("div", { className: "h-3 w-3 rounded-full bg-grey-100" }) }),
                      orderedColumns.map((_2, idx) => /* @__PURE__ */ jsxRuntime.jsx(
                        "td",
                        {
                          className: "px-3 sm:px-4 py-2.5 sm:py-3.5",
                          children: /* @__PURE__ */ jsxRuntime.jsx(
                            "div",
                            {
                              className: `h-3.5 bg-grey-100 rounded-full ${idx % 4 === 0 ? "w-2/5" : idx % 4 === 1 ? "w-3/4" : idx % 4 === 2 ? "w-1/2" : "w-2/3"}`
                            }
                          )
                        },
                        idx
                      ))
                    ] }, `skeleton-${i}`)) : paginatedData.length > 0 ? paginatedData.map((row, rowIndex) => {
                      var _a2;
                      const absoluteRowIndex = startIndex + rowIndex;
                      const rowId = row && typeof row === "object" ? resolveRowId(
                        row,
                        (_a2 = rowObjectIndexMap.get(row)) != null ? _a2 : absoluteRowIndex
                      ) : resolveRowId(row, absoluteRowIndex);
                      const isRowDragOver = dragOverRowId === rowId;
                      const isRowDraggingActive = draggingRowId === rowId;
                      return /* @__PURE__ */ jsxRuntime.jsxs(
                        "tr",
                        {
                          ref: (node) => {
                            if (node) {
                              rowRefs.current.set(rowId, node);
                            } else {
                              rowRefs.current.delete(rowId);
                            }
                          },
                          draggable: canReorderRows && !showRowHandle,
                          onDragStart: showRowHandle ? void 0 : (e) => handleRowDragStart(e, rowId),
                          onDragEnd: showRowHandle ? void 0 : () => handleRowDragEnd(),
                          onDragOver: (e) => handleRowDragOver(e, rowId),
                          onDrop: (e) => handleRowDrop(e, rowId),
                          "aria-grabbed": isRowDraggingActive,
                          title: canReorderRows && !showRowHandle ? "Drag to reorder row" : rowReorderable ? "Clear sorting to reorder rows" : void 0,
                          className: `bg-white transition-colors duration-100 hover:bg-white-150 ${handleRowClicked ? "cursor-pointer" : ""} ${canReorderRows && !showRowHandle ? "cursor-grab active:cursor-grabbing" : ""} ${isRowDragOver ? "bg-primary-100" : ""} ${isRowDraggingActive ? "opacity-60" : ""}`,
                          onClick: () => handleRowClick(row, rowIndex),
                          children: [
                            showRowHandle && /* @__PURE__ */ jsxRuntime.jsx("td", { className: "px-2 sm:px-3 py-2.5 sm:py-3 text-center", children: /* @__PURE__ */ jsxRuntime.jsx(
                              "button",
                              {
                                type: "button",
                                className: `inline-flex items-center justify-center p-0.5 bg-transparent border-0 shadow-none focus:outline-none focus-visible:ring-0 ${canReorderRows ? "cursor-grab text-[var(--rg-text-subtle)] hover:text-[var(--rg-text-primary)] active:cursor-grabbing" : "cursor-not-allowed text-[var(--rg-text-placeholder)]"}`,
                                "data-row-drag-handle": true,
                                draggable: canReorderRows,
                                onDragStart: (e) => handleRowDragStart(e, rowId),
                                onDragEnd: handleRowDragEnd,
                                onClick: (e) => e.stopPropagation(),
                                onMouseDown: (e) => e.stopPropagation(),
                                "aria-label": canReorderRows ? "Reorder row" : "Clear sorting to reorder rows",
                                title: canReorderRows ? "Drag to reorder row" : "Clear sorting to reorder rows",
                                children: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.GripVertical, { size: 14 })
                              }
                            ) }),
                            orderedColumns.map((col) => {
                              let value = getValue(row, String(col.key));
                              if (Array.isArray(value)) {
                                value = value.map((item) => (item == null ? void 0 : item.name) || String(item)).join(", ");
                              }
                              if (value === void 0 || value === null || value === "") {
                                value = "-";
                              }
                              return /* @__PURE__ */ jsxRuntime.jsx(
                                "td",
                                {
                                  className: `px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm whitespace-normal sm:whitespace-nowrap break-words overflow-hidden text-ellipsis${col.align === "center" ? " text-center" : col.align === "right" ? " text-right" : " text-left"}`,
                                  children: (() => {
                                    try {
                                      return col.render ? col.render(value, row) : value;
                                    } catch (e) {
                                      console.error("Render error:", e);
                                      return value || "-";
                                    }
                                  })()
                                },
                                String(col.key)
                              );
                            })
                          ]
                        },
                        rowId
                      );
                    }) : /* @__PURE__ */ jsxRuntime.jsx("tr", { children: /* @__PURE__ */ jsxRuntime.jsx(
                      "td",
                      {
                        colSpan: orderedColumns.length + (showRowHandle ? 1 : 0),
                        className: "py-16 text-center",
                        children: /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex flex-col items-center gap-3", children: [
                          /* @__PURE__ */ jsxRuntime.jsx(
                            lucideReact.SearchX,
                            {
                              size: 40,
                              strokeWidth: 1.25,
                              className: "text-grey-200"
                            }
                          ),
                          /* @__PURE__ */ jsxRuntime.jsxs("div", { children: [
                            /* @__PURE__ */ jsxRuntime.jsx("p", { className: "text-sm font-medium text-grey-300", children: "No results found" }),
                            /* @__PURE__ */ jsxRuntime.jsx("p", { className: "text-xs text-grey-200 mt-1", children: "Try adjusting your search or filters" })
                          ] })
                        ] })
                      }
                    ) }) })
                  ] })
                }
              )
            }
          ),
          pagination && /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "bg-white border-t border-grey-100 px-3 sm:px-5 py-3 flex flex-col sm:flex-row sm:justify-end items-start sm:items-center gap-3 sm:gap-6", children: [
            /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-center gap-2", children: [
              /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-[11px] sm:text-xs text-grey-300 font-medium", children: "Rows per page" }),
              /* @__PURE__ */ jsxRuntime.jsx(
                RowsPerPageDropdown,
                {
                  value: rowsPerPage,
                  totalRows: searchedData.length,
                  storageKey,
                  onChange: (val) => {
                    isUserAction.current = true;
                    setRowsPerPage(val);
                    setCurrentPage(1);
                  }
                }
              )
            ] }),
            /* @__PURE__ */ jsxRuntime.jsx("div", { className: "text-[11px] sm:text-xs text-grey-300 font-medium tabular-nums", children: searchedData.length > 0 ? rowsPerPage === "all" ? `All ${searchedData.length} results` : `${(currentPage - 1) * rowsPerPage + 1}\u2013${Math.min(
              currentPage * rowsPerPage,
              searchedData.length
            )} of ${searchedData.length}` : "0 results" }),
            rowsPerPage !== "all" && /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex items-center gap-1", children: [
              /* @__PURE__ */ jsxRuntime.jsx(
                primaryButton_default,
                {
                  disabled: currentPage === 1,
                  onClick: () => handlePageChange(1),
                  className: "!px-2 !py-1.5",
                  icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.ChevronsLeft, { size: 15 }),
                  text: ""
                }
              ),
              /* @__PURE__ */ jsxRuntime.jsx(
                primaryButton_default,
                {
                  disabled: currentPage === 1,
                  onClick: () => handlePageChange((p) => p - 1),
                  className: "!px-2 !py-1.5",
                  icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.ChevronLeft, { size: 15 }),
                  text: ""
                }
              ),
              /* @__PURE__ */ jsxRuntime.jsxs("span", { className: "text-[11px] sm:text-xs text-dark-200 font-medium px-2 tabular-nums", children: [
                currentPage,
                " / ",
                Math.ceil(searchedData.length / rowsPerPage) || 1
              ] }),
              /* @__PURE__ */ jsxRuntime.jsx(
                primaryButton_default,
                {
                  disabled: currentPage * rowsPerPage >= searchedData.length,
                  onClick: () => handlePageChange((p) => p + 1),
                  className: "!px-2 !py-1.5",
                  icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.ChevronRight, { size: 15 }),
                  text: ""
                }
              ),
              /* @__PURE__ */ jsxRuntime.jsx(
                primaryButton_default,
                {
                  disabled: currentPage * rowsPerPage >= searchedData.length,
                  onClick: () => {
                    const maxPage = Math.ceil(searchedData.length / rowsPerPage) || 1;
                    handlePageChange(maxPage);
                  },
                  className: "!px-2 !py-1.5",
                  icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.ChevronsRight, { size: 15 }),
                  text: ""
                }
              )
            ] })
          ] })
        ] }),
        openFilterCol && reactDom.createPortal(
          /* @__PURE__ */ jsxRuntime.jsx("div", { className: `rg-grid rg-theme-${theme}`, children: /* @__PURE__ */ jsxRuntime.jsxs(
            "div",
            {
              ref: popoverRef,
              className: "absolute z-[9999] bg-white shadow-xl border border-grey-100 rounded-xl p-4",
              style: {
                top: `${popoverPosition.top}px`,
                left: `${popoverPosition.left}px`,
                minWidth: "200px"
              },
              children: [
                /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "mb-3 text-xs font-semibold text-grey-300 uppercase tracking-wider", children: [
                  "Filter by",
                  " ",
                  ((_a = safeColumns.find((c) => String(c.key) === openFilterCol)) == null ? void 0 : _a.label) || openFilterCol
                ] }),
                /* @__PURE__ */ jsxRuntime.jsxs("label", { className: "flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white-200 cursor-pointer transition-colors mb-1", children: [
                  /* @__PURE__ */ jsxRuntime.jsx(
                    "input",
                    {
                      type: "checkbox",
                      className: "accent-primary-400 cursor-pointer w-3.5 h-3.5",
                      checked: (activeFilters[openFilterCol] || []).length === getUniqueValues(openFilterCol).length,
                      onChange: () => handleSelectAll(
                        openFilterCol,
                        getUniqueValues(openFilterCol)
                      )
                    }
                  ),
                  /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm font-medium text-dark-200", children: "Select all" })
                ] }),
                /* @__PURE__ */ jsxRuntime.jsx("div", { className: "h-px bg-grey-100 my-1.5" }),
                /* @__PURE__ */ jsxRuntime.jsx("div", { className: "max-h-48 overflow-y-auto space-y-0.5", children: getUniqueValues(openFilterCol).map((value) => /* @__PURE__ */ jsxRuntime.jsxs(
                  "label",
                  {
                    className: "flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white-200 cursor-pointer transition-colors",
                    children: [
                      /* @__PURE__ */ jsxRuntime.jsx(
                        "input",
                        {
                          type: "checkbox",
                          className: "accent-primary-400 cursor-pointer w-3.5 h-3.5",
                          checked: (activeFilters[openFilterCol] || []).includes(
                            value
                          ),
                          onChange: () => toggleFilterValue(openFilterCol, value)
                        }
                      ),
                      /* @__PURE__ */ jsxRuntime.jsx("span", { className: "text-sm text-dark-200", children: value })
                    ]
                  },
                  value
                )) })
              ]
            }
          ) }),
          document.body
        )
      ] })
    }
  );
}

exports.AdvancedTable = AdvancedTable;
exports.DarkLightModeSwitch = DarkLightModeSwitch;
exports.RGGrid = AdvancedTable;
//# sourceMappingURL=index.js.map
//# sourceMappingURL=index.js.map