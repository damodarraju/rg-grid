// ─── Primary public API ───────────────────────────────────────────────────────
export { default as RGGrid } from "./components/advancedTable";
export type { AdvancedTableProps as RGGridProps } from "./components/advancedTable";
export type { Column } from "./components/advancedTable";

// ─── Standalone components ────────────────────────────────────────────────────
export { DarkLightModeSwitch } from "./components/darkLightModeSwitch";
export type { DarkLightModeSwitchProps } from "./components/darkLightModeSwitch";

// ─── Legacy aliases (backward compatible) ────────────────────────────────────
export { default as AdvancedTable } from "./components/advancedTable";
export type { AdvancedTableProps } from "./components/advancedTable";
