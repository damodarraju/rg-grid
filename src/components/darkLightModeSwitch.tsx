"use client";

import React, { useState, useEffect } from "react";
import { Moon, Sun } from "lucide-react";

export type DarkLightModeSwitchProps = {
  /** Storage key for persisting theme preference. Defaults to "rg-theme" */
  storageKey?: string;
  /** Called after the theme changes, receives the new theme value */
  onChange?: (theme: "light" | "dark") => void;
  /** Controlled theme value. When provided, parent state is the source of truth. */
  theme?: "light" | "dark";
  /** Initial fallback theme when no persisted value exists. */
  defaultTheme?: "light" | "dark";
  /** Persist to localStorage. Defaults to true. */
  persist?: boolean;
  /** Sync `html.dark` class for app-wide dark mode. Defaults to true. */
  syncWithDocumentClass?: boolean;
};

/**
 * DarkLightModeSwitch
 *
 * A standalone pill-style toggle that switches between light and dark mode.
 * Reads / writes to localStorage and toggles the `html.dark` class so it
 * stays in sync with both AdvancedTable and Tailwind dark-mode utilities.
 *
 * Usage:
 *   import { DarkLightModeSwitch } from "@rg-grid/rg-grid";
 *   <DarkLightModeSwitch />
 */
export function DarkLightModeSwitch({
  storageKey = "rg-theme",
  onChange,
  theme: controlledTheme,
  defaultTheme,
  persist = true,
  syncWithDocumentClass = true,
}: DarkLightModeSwitchProps = {}) {
  const isControlled = controlledTheme !== undefined;
  const [internalTheme, setInternalTheme] = useState<"light" | "dark">(
    defaultTheme ?? "light",
  );
  const theme = controlledTheme ?? internalTheme;

  // SSR-safe: hydrate from localStorage / system preference (uncontrolled only)
  useEffect(() => {
    if (isControlled) return;

    try {
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      const systemTheme: "light" | "dark" = systemDark ? "dark" : "light";

      let initial = defaultTheme ?? systemTheme;
      if (persist) {
        const stored = localStorage.getItem(storageKey) as
          | "light"
          | "dark"
          | null;
        if (stored === "light" || stored === "dark") {
          initial = stored;
        }
      }

      setInternalTheme(initial);
    } catch {
      // localStorage may be blocked — fall back safely
      setInternalTheme(defaultTheme ?? "light");
    }
  }, [defaultTheme, isControlled, persist, storageKey]);

  useEffect(() => {
    if (!syncWithDocumentClass) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [syncWithDocumentClass, theme]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    if (!isControlled) {
      setInternalTheme(next);
    }
    if (persist) {
      try {
        localStorage.setItem(storageKey, next);
      } catch {
        // localStorage may be blocked
      }
    }
    onChange?.(next);
  };

  return (
    /* 
      The wrapper carries the .rg-grid class so that all the scoped
      CSS tokens and .rg-theme-switch styles apply even when this
      component is used outside of AdvancedTable.
      `display: contents` makes the wrapper invisible to layout — it
      is as if the <button> were a direct child of the parent.
    */
    <div className={`rg-grid rg-theme-${theme}`} style={{ display: "contents" }}>
      <button
        type="button"
        role="switch"
        aria-checked={theme === "dark"}
        className="rg-theme-switch"
        onClick={toggleTheme}
        aria-label="Toggle dark mode"
        title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      >
        <Sun size={13} aria-hidden="true" />
        <span className="rg-switch-track">
          <span className="rg-switch-thumb" />
        </span>
        <Moon size={13} aria-hidden="true" />
      </button>
    </div>
  );
}

export default DarkLightModeSwitch;
