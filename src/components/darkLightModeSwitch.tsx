"use client";

import React, { useState, useEffect } from "react";
import { Moon, Sun } from "lucide-react";

export type DarkLightModeSwitchProps = {
  /** Storage key for persisting theme preference. Defaults to "rg-theme" */
  storageKey?: string;
  /** Called after the theme changes, receives the new theme value */
  onChange?: (theme: "light" | "dark") => void;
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
}: DarkLightModeSwitchProps = {}) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // SSR-safe: hydrate from localStorage / system preference
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey) as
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
      /* localStorage may be blocked — fall back to light */
    }
  }, [storageKey]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {}
    document.documentElement.classList.toggle("dark", next === "dark");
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

