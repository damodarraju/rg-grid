import { useCallback, useEffect, useMemo, useState } from "react";
import type React from "react";
import { createPortal } from "react-dom";
import { useGridRules, type Rule, type RuleAction } from "../hooks/useGridRules";
import type { GridPlugin } from "./types";

type RulesPluginOptions<T> = {
  data: T[];
  rules?: Rule<T>[];
  getRowId: (row: T, index: number) => string;
  getValue: (row: T, columnKey: string) => any;
  theme: "light" | "dark";
  scrollContainer?: HTMLElement | null;
};

type RuleTooltip = {
  message: string;
  action: RuleAction;
  top: number;
  left: number;
};

export const useRulesPlugin = <T,>({
  data,
  rules,
  getRowId,
  getValue,
  theme,
  scrollContainer,
}: RulesPluginOptions<T>): GridPlugin<T> => {
  const { getCellMeta } = useGridRules<T>(data, rules, { getRowId, getValue });
  const [tooltip, setTooltip] = useState<RuleTooltip | null>(null);

  const showTooltip = useCallback(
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
      setTooltip({
        message,
        action,
        top,
        left: clampedLeft,
      });
    },
    [],
  );

  const hideTooltip = useCallback(() => {
    setTooltip(null);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setTooltip(null);
    };
    if (scrollContainer) {
      scrollContainer.addEventListener("scroll", handleScroll, {
        passive: true,
      });
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      if (scrollContainer) {
        scrollContainer.removeEventListener("scroll", handleScroll);
      }
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [scrollContainer]);

  return useMemo(
    () => ({
      name: "rules",
      hooks: {
        onCellRender: (ctx) => {
          const meta = getCellMeta(ctx.rowId, ctx.columnKey);
          if (!meta) return undefined;
          const action = meta.action;
          const message = meta.messages?.filter(Boolean).join(" • ");
          if (!message) return undefined;
          return {
            className: ` rg-rule-cell rg-rule-${action}`,
            dataAttrs: {
              "data-rule": action,
              "data-rule-count": meta.matches?.length
                ? String(meta.matches.length)
                : undefined,
              "data-rule-message": message,
            },
            onMouseEnter: (event) => showTooltip(event, message, action),
            onMouseLeave: hideTooltip,
          };
        },
        renderOverlay: () =>
          tooltip
            ? createPortal(
                <div className={`rg-grid rg-theme-${theme}`}>
                  <div
                    className={`rg-rule-tooltip rg-rule-tooltip-${tooltip.action}`}
                    style={{
                      top: `${tooltip.top}px`,
                      left: `${tooltip.left}px`,
                    }}
                    role="tooltip"
                    aria-live="polite"
                  >
                    {tooltip.message}
                  </div>
                </div>,
                document.body,
              )
            : null,
      },
    }),
    [getCellMeta, showTooltip, hideTooltip, tooltip, theme],
  );
};
