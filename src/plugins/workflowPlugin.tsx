import { useCallback, useEffect, useMemo, useState } from "react";
import type React from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { useWorkflow, type WorkflowConfig } from "../hooks/useWorkflow";
import type { CellRenderContext, GridPlugin } from "./types";

type WorkflowPluginOptions<T> = {
  workflow?: WorkflowConfig<T>;
  onStateChange?: (row: T, newState: string) => void;
  getValue: (row: T, columnKey: string) => any;
  theme: "light" | "dark";
  scrollContainer?: HTMLElement | null;
};

type WorkflowPopover<T> = {
  rowId: string;
  columnKey: string;
  row: T;
  currentState: string;
  options: string[];
  top: number;
  left: number;
  updateCell: (
    rowId: string,
    columnKey: string,
    nextValue: any,
    source?: string,
  ) => { previousRow: T; nextRow: T } | null;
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

export const useWorkflowPlugin = <T,>({
  workflow,
  onStateChange,
  getValue,
  theme,
  scrollContainer,
}: WorkflowPluginOptions<T>): GridPlugin<T> => {
  const workflowApi = useWorkflow<T>(workflow, { getValue });
  const workflowColumnKey = workflow ? String(workflow.column) : null;
  const [popover, setPopover] = useState<WorkflowPopover<T> | null>(null);

  const closePopover = useCallback(() => setPopover(null), []);

  const openPopover = useCallback(
    (event: React.MouseEvent<HTMLElement>, ctx: CellRenderContext<T>) => {
      if (!workflowApi || !workflowColumnKey) return;
      if (
        popover &&
        popover.rowId === ctx.rowId &&
        popover.columnKey === ctx.columnKey
      ) {
        setPopover(null);
        return;
      }

      const currentState = workflowApi.getState(ctx.row);
      const options = workflowApi.getAllowedTransitions(currentState);
      if (!workflowApi.allowTransitions || options.length === 0) return;

      const rect = event.currentTarget.getBoundingClientRect();
      const viewportWidth =
        typeof window !== "undefined" ? window.innerWidth : rect.right + 16;
      const popoverWidth = 220;
      const gutter = 12;
      const rawLeft = rect.left + window.scrollX;
      const maxLeft = window.scrollX + viewportWidth - popoverWidth - gutter;
      const clampedLeft = Math.max(gutter, Math.min(rawLeft, maxLeft));

      setPopover({
        rowId: ctx.rowId,
        columnKey: ctx.columnKey,
        row: ctx.row,
        currentState,
        options,
        top: rect.bottom + window.scrollY + 8,
        left: clampedLeft,
        updateCell: ctx.updateCell,
      });
    },
    [workflowApi, workflowColumnKey, popover],
  );

  useEffect(() => {
    const handleScroll = () => setPopover(null);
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

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".rg-workflow-popover")) return;
      setPopover(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return useMemo(
    () => ({
      name: "workflow",
      hooks: {
        onCellRender: (ctx) => {
          if (!workflowApi || !workflowColumnKey) return undefined;
          if (ctx.columnKey !== workflowColumnKey) return undefined;

          const currentState = workflowApi.getState(ctx.row);
          const allowedTransitions =
            workflowApi.getAllowedTransitions(currentState);
          const canEditState =
            workflowApi.allowTransitions &&
            currentState &&
            allowedTransitions.length > 0;
          const tone = resolveWorkflowTone(currentState);
          const pillLabel = formatWorkflowState(currentState);

          if (!canEditState) {
            return {
              render: () => (
                <span className="rg-status" data-status={tone}>
                  {pillLabel}
                </span>
              ),
            };
          }

          return {
            render: () => (
              <button
                type="button"
                className="rg-status rg-workflow-pill"
                data-status={tone}
                onClick={(event) => {
                  event.stopPropagation();
                  openPopover(event, ctx);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  openPopover(event, ctx);
                }}
                onMouseDown={(event) => event.stopPropagation()}
                aria-label="Edit workflow state"
              >
                <span>{pillLabel}</span>
                <ChevronDown size={12} className="rg-workflow-caret" />
              </button>
            ),
          };
        },
        renderOverlay: () =>
          popover && workflowApi
            ? createPortal(
                <div className={`rg-grid rg-theme-${theme}`}>
                  <div
                    className="rg-workflow-popover"
                    style={{
                      top: `${popover.top}px`,
                      left: `${popover.left}px`,
                    }}
                    onMouseDown={(event) => event.stopPropagation()}
                  >
                    <div className="rg-workflow-popover-header">Workflow</div>
                    <div className="rg-workflow-popover-current">
                      <span
                        className="rg-status"
                        data-status={resolveWorkflowTone(popover.currentState)}
                      >
                        {formatWorkflowState(popover.currentState)}
                      </span>
                    </div>
                    <div className="rg-workflow-popover-label">Move to</div>
                    <div className="space-y-1">
                      {popover.options.map((option) => (
                        <button
                          key={option}
                          type="button"
                          className="rg-workflow-option"
                          onClick={(event) => {
                            event.stopPropagation();
                            const currentState = popover.currentState;
                            if (
                              !workflowApi ||
                              !workflowApi.canTransition(
                                currentState,
                                option,
                              )
                            ) {
                              return;
                            }
                            const change = popover.updateCell(
                              popover.rowId,
                              popover.columnKey,
                              option,
                              "workflow",
                            );
                            if (change) {
                              onStateChange?.(change.nextRow, option);
                            }
                            setPopover(null);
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
              )
            : null,
      },
    }),
    [
      workflowApi,
      workflowColumnKey,
      openPopover,
      popover,
      theme,
      onStateChange,
    ],
  );
};
