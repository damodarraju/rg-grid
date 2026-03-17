import { renderHook } from "@testing-library/react";
import type { AdvancedTableProps, Column } from "../../../components/advancedTable";
import { useFeaturePipeline } from "../../../hooks/useFeaturePipeline";
import type { GridApi } from "../../../plugins/types";
import { useTreeFeaturePlugin } from "../../tree/useTreeFeaturePlugin";
import { useAISearchFeaturePlugin } from "../useAISearchFeaturePlugin";

type Employee = {
  id: string;
  managerId?: string;
  name: string;
  region: string;
  revenue: number;
};

const columns: Column<Employee>[] = [
  { key: "name", label: "Name" },
  { key: "region", label: "Region" },
  { key: "revenue", label: "Revenue" },
];

const data: Employee[] = [
  { id: "ceo", name: "CEO", region: "NA", revenue: 500000 },
  { id: "cto", managerId: "ceo", name: "CTO", region: "NA", revenue: 230000 },
  { id: "eng", managerId: "cto", name: "Engineer", region: "EMEA", revenue: 90000 },
  { id: "ops", managerId: "ceo", name: "Operations", region: "APAC", revenue: 120000 },
];

const getValue = (row: Employee, key: string): unknown =>
  (row as Record<string, unknown>)[key];

const api: GridApi<Employee> = {
  getRowId: (row) => row.id,
  getValue,
  updateCell: () => null,
};

const options: AdvancedTableProps<Employee> = {
  data,
  columns,
};

describe("useAISearchFeaturePlugin", () => {
  it("filters rows using matched row ids when AI mode is active", () => {
    const { result } = renderHook(() => {
      const aiPlugin = useAISearchFeaturePlugin<Employee>({
        mode: "ai",
        enabled: true,
        status: "success",
        result: {
          summary: "Found matching region",
          matchedRowIds: ["ops"],
        },
        error: null,
        applyRowFilter: true,
      });

      return useFeaturePipeline<Employee>({
        data,
        columns,
        plugins: [aiPlugin],
        options,
        api,
      });
    });

    expect(result.current.rows.map((row) => row.id)).toEqual(["ops"]);
  });

  it("preserves tree ancestors for matched descendants", () => {
    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<Employee>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      });

      const aiPlugin = useAISearchFeaturePlugin<Employee>({
        mode: "ai",
        enabled: true,
        status: "success",
        result: {
          summary: "Matched engineer row",
          matchedRowIds: ["eng"],
        },
        error: null,
        applyRowFilter: true,
      });

      return useFeaturePipeline<Employee>({
        data,
        columns,
        plugins: [treePlugin, aiPlugin],
        options,
        api,
      });
    });

    expect(result.current.rows.map((row) => row.id)).toEqual(["ceo", "cto", "eng"]);
  });

  it("does not filter rows when mode is standard", () => {
    const { result } = renderHook(() => {
      const aiPlugin = useAISearchFeaturePlugin<Employee>({
        mode: "standard",
        enabled: true,
        status: "success",
        result: {
          summary: "Matched one row",
          matchedRowIds: ["ops"],
        },
        error: null,
        applyRowFilter: true,
      });

      return useFeaturePipeline<Employee>({
        data,
        columns,
        plugins: [aiPlugin],
        options,
        api,
      });
    });

    expect(result.current.rows.map((row) => row.id)).toEqual([
      "ceo",
      "cto",
      "eng",
      "ops",
    ]);
  });
});
