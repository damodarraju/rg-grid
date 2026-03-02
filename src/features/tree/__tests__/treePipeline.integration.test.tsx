import { act, renderHook } from "@testing-library/react";
import type { AdvancedTableProps, Column } from "../../../components/advancedTable";
import { useFilteringFeaturePlugin } from "../../filtering/useFilteringFeaturePlugin";
import { usePaginationFeaturePlugin } from "../../pagination/usePaginationFeaturePlugin";
import { useRulesFeaturePlugin } from "../../rules/useRulesFeaturePlugin";
import { useSortingFeaturePlugin } from "../../sorting/useSortingFeaturePlugin";
import { useTreeFeaturePlugin } from "../useTreeFeaturePlugin";
import { useWorkflowFeaturePlugin } from "../../workflow/useWorkflowFeaturePlugin";
import { useFeaturePipeline } from "../../../hooks/useFeaturePipeline";
import type { Rule } from "../../../hooks/useGridRules";
import type { GridApi } from "../../../plugins/types";

type EmployeeRow = {
  id: string;
  managerId?: string;
  name: string;
  role: string;
  status: "draft" | "review" | "approved";
};

const employeeColumns: Column<EmployeeRow>[] = [
  { key: "name", label: "Name" },
  { key: "role", label: "Role" },
  { key: "status", label: "Status" },
];

const employeeData: EmployeeRow[] = [
  { id: "ceo", name: "CEO", role: "Executive", status: "approved" },
  {
    id: "cto",
    managerId: "ceo",
    name: "CTO",
    role: "Technology",
    status: "review",
  },
  {
    id: "cfo",
    managerId: "ceo",
    name: "CFO",
    role: "Finance",
    status: "draft",
  },
  {
    id: "eng",
    managerId: "cto",
    name: "Engineer",
    role: "Engineer",
    status: "draft",
  },
];

const getValue = (row: EmployeeRow, key: string): unknown => {
  return (row as Record<string, unknown>)[key];
};

describe("Tree plugin integration with feature pipeline", () => {
  it("sorts only inside sibling groups (tree + sorting)", () => {
    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<EmployeeRow>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      });
      const sortingPlugin = useSortingFeaturePlugin<EmployeeRow>({
        enabled: true,
        sortConfig: {
          key: "name",
          direction: "asc",
        },
        getValue,
      });

      const api: GridApi<EmployeeRow> = {
        getRowId: (row) => row.id,
        getValue,
        updateCell: () => null,
      };

      const options: AdvancedTableProps<EmployeeRow> = {
        data: employeeData,
        columns: employeeColumns,
      };

      return useFeaturePipeline<EmployeeRow>({
        data: employeeData,
        columns: employeeColumns,
        plugins: [treePlugin, sortingPlugin],
        options,
        api,
      });
    });

    expect(result.current.rows.map((row) => row.id)).toEqual([
      "ceo",
      "cfo",
      "cto",
      "eng",
    ]);
  });

  it("preserves parents when descendants match filters (tree + filtering)", () => {
    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<EmployeeRow>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      });
      const filteringPlugin = useFilteringFeaturePlugin<EmployeeRow>({
        columnFilters: {},
        globalFilter: "engineer",
        getValue,
      });

      const api: GridApi<EmployeeRow> = {
        getRowId: (row) => row.id,
        getValue,
        updateCell: () => null,
      };

      const options: AdvancedTableProps<EmployeeRow> = {
        data: employeeData,
        columns: employeeColumns,
      };

      return useFeaturePipeline<EmployeeRow>({
        data: employeeData,
        columns: employeeColumns,
        plugins: [treePlugin, filteringPlugin],
        options,
        api,
      });
    });

    expect(result.current.rows.map((row) => row.id)).toEqual(["ceo", "cto", "eng"]);
  });

  it("paginates after tree flattening (tree + pagination)", () => {
    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<EmployeeRow>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      });
      const paginationPlugin = usePaginationFeaturePlugin<EmployeeRow>({
        enabled: true,
        currentPage: 2,
        pageSize: 2,
      });

      const api: GridApi<EmployeeRow> = {
        getRowId: (row) => row.id,
        getValue,
        updateCell: () => null,
      };

      const options: AdvancedTableProps<EmployeeRow> = {
        data: employeeData,
        columns: employeeColumns,
      };

      return useFeaturePipeline<EmployeeRow>({
        data: employeeData,
        columns: employeeColumns,
        plugins: [treePlugin, paginationPlugin],
        options,
        api,
      });
    });

    expect(result.current.rows.map((row) => row.id)).toEqual(["eng", "cfo"]);
  });

  it("keeps rules metadata on flattened visible rows (tree + rules)", () => {
    const rules: Rule<EmployeeRow>[] = [
      {
        column: "role",
        condition: (value) => String(value).toLowerCase() === "engineer",
        action: "warn",
        message: "Engineering row",
      },
    ];

    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<EmployeeRow>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      });
      const rulesPlugin = useRulesFeaturePlugin<EmployeeRow>({
        data: employeeData,
        rules,
        getRowId: (row) => row.id,
        getValue,
      });

      const api: GridApi<EmployeeRow> = {
        getRowId: (row) => row.id,
        getValue,
        updateCell: () => null,
      };

      const options: AdvancedTableProps<EmployeeRow> = {
        data: employeeData,
        columns: employeeColumns,
      };

      return useFeaturePipeline<EmployeeRow>({
        data: employeeData,
        columns: employeeColumns,
        plugins: [treePlugin, rulesPlugin],
        options,
        api,
      });
    });

    const engineerRow = result.current.rows.find((row) => row.id === "eng");
    expect(engineerRow).toBeDefined();
    expect(engineerRow?.meta.ruleCount).toBe(1);
    expect(engineerRow?.meta.depth).toBe(2);
  });

  it("keeps workflow transitions functional on tree rows (tree + workflow)", () => {
    const updateCell = jest.fn(
      (
        rowId: string | number,
        columnKey: string,
        nextValue: unknown,
      ): { previousRow: EmployeeRow; nextRow: EmployeeRow } | null => {
        const row = employeeData.find((item) => item.id === String(rowId));
        if (!row) return null;

        return {
          previousRow: row,
          nextRow: {
            ...row,
            [columnKey]: nextValue,
          } as EmployeeRow,
        };
      },
    );

    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<EmployeeRow>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      });
      const workflowPlugin = useWorkflowFeaturePlugin<EmployeeRow>({
        workflow: {
          column: "status",
          states: ["draft", "review", "approved"],
          transitions: {
            draft: ["review"],
            review: ["approved"],
            approved: [],
          },
          allowTransitions: true,
        },
        getValue,
      });

      const api: GridApi<EmployeeRow> = {
        getRowId: (row) => row.id,
        getValue,
        updateCell,
      };

      const options: AdvancedTableProps<EmployeeRow> = {
        data: employeeData,
        columns: employeeColumns,
      };

      return useFeaturePipeline<EmployeeRow>({
        data: employeeData,
        columns: employeeColumns,
        plugins: [treePlugin, workflowPlugin],
        options,
        api,
      });
    });

    const workflowApi = result.current.pluginApis.workflow as {
      transitionRow: (rowId: string | number, toState: string) => boolean;
    };

    let transitionResult = false;
    act(() => {
      transitionResult = workflowApi.transitionRow("cto", "approved");
    });

    expect(transitionResult).toBe(true);
    expect(updateCell).toHaveBeenCalledWith("cto", "status", "approved", "workflow");
  });
});
