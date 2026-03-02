import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RGGrid, { type Column, type RGGridHandle } from "./advancedTable";
import type { Rule } from "../hooks/useGridRules";
import type { WorkflowConfig } from "../hooks/useWorkflow";

type GridRow = {
  id: number;
  name: string;
  status: string;
  mrr: number;
};

const columns: Column<GridRow>[] = [
  { key: "name", label: "Name", sortable: true, editable: true },
  { key: "status", label: "Status", sortable: true, editable: true },
  { key: "mrr", label: "MRR", sortable: true, editable: true, align: "right" },
];

const getBodyRows = (container: HTMLElement): HTMLTableRowElement[] => {
  return Array.from(container.querySelectorAll("tbody tr")).filter(
    (row) => row.querySelectorAll("td").length > 0,
  ) as HTMLTableRowElement[];
};

const getNameOrder = (container: HTMLElement, withRowHandle: boolean): string[] => {
  const nameIndex = withRowHandle ? 1 : 0;
  return getBodyRows(container).map(
    (row) => row.querySelectorAll("td")[nameIndex]?.textContent?.trim() ?? "",
  );
};

const createDataTransfer = (): DataTransfer =>
  ({
    setData: vi.fn(),
    getData: vi.fn(),
    effectAllowed: "move",
    dropEffect: "move",
  }) as unknown as DataTransfer;

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  window.localStorage.clear();
});

describe("RGGrid regressions", () => {
  it("shows rule tooltip on hover and cleans it up on mouse leave", async () => {
    const rules: Rule<GridRow>[] = [
      {
        column: "status",
        condition: (value) => value === "At Risk",
        action: "warn",
        message: "Account is at risk",
      },
    ];

    render(
      <RGGrid
        data={[{ id: 1, name: "Nimbus", status: "At Risk", mrr: 5000 }]}
        columns={columns}
        rules={rules}
        theme="light"
        rowReorderable={false}
      />,
    );

    const statusCell = screen.getByText("At Risk").closest("td");
    expect(statusCell).not.toBeNull();

    await waitFor(() => {
      expect(statusCell).toHaveAttribute("data-rule-message", "Account is at risk");
    });

    fireEvent.mouseEnter(statusCell!);

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Account is at risk");

    fireEvent.mouseLeave(statusCell!);
    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });
  });

  it("keeps sorting authoritative when row reorder is attempted while sorted", async () => {
    const data: GridRow[] = [
      { id: 1, name: "Bravo", status: "draft", mrr: 100 },
      { id: 2, name: "Charlie", status: "draft", mrr: 200 },
      { id: 3, name: "Alpha", status: "draft", mrr: 300 },
    ];

    const { container } = render(
      <RGGrid
        data={data}
        columns={columns}
        theme="light"
        rowReorderable
        showRowDragHandle
        getRowId={(row) => row.id}
      />,
    );

    expect(getNameOrder(container, true)).toEqual(["Bravo", "Charlie", "Alpha"]);

    const initialRows = getBodyRows(container);
    const sourceHandle = initialRows[0].querySelector(
      "[data-row-drag-handle]",
    ) as HTMLElement | null;
    expect(sourceHandle).not.toBeNull();

    fireEvent.dragStart(sourceHandle!, { dataTransfer: createDataTransfer() });
    fireEvent.dragOver(initialRows[2], { dataTransfer: createDataTransfer() });
    fireEvent.dragEnd(sourceHandle!, { dataTransfer: createDataTransfer() });

    await waitFor(() => {
      expect(getNameOrder(container, true)).toEqual(["Charlie", "Alpha", "Bravo"]);
    });

    fireEvent.click(screen.getByText("Name"));

    await waitFor(() => {
      expect(getNameOrder(container, true)).toEqual(["Alpha", "Bravo", "Charlie"]);
    });

    const sortedRows = getBodyRows(container);
    const sortedHandle = sortedRows[0].querySelector(
      "[data-row-drag-handle]",
    ) as HTMLElement | null;
    expect(sortedHandle).not.toBeNull();

    fireEvent.dragStart(sortedHandle!, { dataTransfer: createDataTransfer() });
    fireEvent.dragOver(sortedRows[2], { dataTransfer: createDataTransfer() });
    fireEvent.dragEnd(sortedHandle!, { dataTransfer: createDataTransfer() });

    await waitFor(() => {
      expect(getNameOrder(container, true)).toEqual(["Alpha", "Bravo", "Charlie"]);
    });
  });

  it("applies global filtering with pagination still active", async () => {
    const data: GridRow[] = Array.from({ length: 11 }, (_, index) => ({
      id: index + 1,
      name: `Row ${index + 1}`,
      status: "draft",
      mrr: index + 1,
    }));

    const { container } = render(
      <RGGrid
        data={data}
        columns={columns}
        theme="light"
        rowReorderable={false}
        pagination
        defaultPageSize={10}
      />,
    );

    expect(getBodyRows(container)).toHaveLength(10);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "Row 11" } });

    await waitFor(() => {
      expect(screen.getByText("Row 11")).toBeInTheDocument();
    });

    expect(screen.queryByText("Row 1")).not.toBeInTheDocument();
    expect(getBodyRows(container)).toHaveLength(1);

    fireEvent.change(searchInput, { target: { value: "" } });
    await waitFor(() => {
      expect(getBodyRows(container)).toHaveLength(10);
    });
  });

  it("transitions workflow state and emits onStateChange", async () => {
    const onStateChange = vi.fn();
    const workflow: WorkflowConfig<GridRow> = {
      column: "status",
      states: ["draft", "review", "approved", "rejected"],
      transitions: {
        draft: ["review"],
        review: ["approved", "rejected"],
        rejected: ["review"],
      },
    };

    render(
      <RGGrid
        data={[{ id: 1, name: "Acme", status: "draft", mrr: 1000 }]}
        columns={columns}
        theme="light"
        rowReorderable={false}
        workflow={workflow}
        onStateChange={onStateChange}
      />,
    );

    const editButton = await screen.findByRole("button", {
      name: "Edit workflow state",
    });
    fireEvent.click(editButton);

    expect(await screen.findByText("Move to")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Review"));

    await waitFor(() => {
      expect(screen.queryByText("Move to")).not.toBeInTheDocument();
    });

    const reviewCell = screen.getByText("Review").closest("td");
    expect(reviewCell).toHaveAttribute("data-workflow-state", "review");
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange.mock.calls[0][1]).toBe("review");
  });

  it("records audit logs from inline edit and supports imperative audit APIs", async () => {
    const gridRef = React.createRef<RGGridHandle>();
    const onAuditLog = vi.fn();

    render(
      <RGGrid
        ref={gridRef}
        data={[{ id: 1, name: "Alpha", status: "draft", mrr: 100 }]}
        columns={columns}
        theme="light"
        rowReorderable={false}
        audit={{ enabled: true, getUser: () => "qa@rggrid.com" }}
        onAuditLog={onAuditLog}
      />,
    );

    await waitFor(() => {
      expect(gridRef.current).not.toBeNull();
    });

    const editableCell = screen.getByText("Alpha").closest("td");
    expect(editableCell).not.toBeNull();
    fireEvent.doubleClick(editableCell!);

    const editInput = await screen.findByDisplayValue("Alpha");
    fireEvent.change(editInput, { target: { value: "Beta" } });
    fireEvent.keyDown(editInput, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText("Beta")).toBeInTheDocument();
    });

    expect(onAuditLog).toHaveBeenCalledTimes(1);

    const editedCell = screen.getByText("Beta").closest("td");
    expect(editedCell).toHaveAttribute("data-edited", "true");

    const logs = gridRef.current?.getAuditLogs?.() ?? [];
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      column: "name",
      oldValue: "Alpha",
      newValue: "Beta",
    });

    gridRef.current?.clearAuditLogs?.();
    expect(gridRef.current?.getAuditLogs?.()).toHaveLength(0);

    const auditPlugin = gridRef.current?.getPlugin?.("audit") as
      | { getAuditLogs?: () => unknown[] }
      | undefined;
    expect(auditPlugin?.getAuditLogs?.()).toHaveLength(0);
  });
});

