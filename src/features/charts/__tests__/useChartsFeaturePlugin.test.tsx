import { act, renderHook } from "@testing-library/react";
import type { AdvancedTableProps, Column } from "../../../components/advancedTable";
import { useFeaturePipeline } from "../../../hooks/useFeaturePipeline";
import type { GridApi } from "../../../plugins/types";
import { useFilteringFeaturePlugin } from "../../filtering/useFilteringFeaturePlugin";
import { useSortingFeaturePlugin } from "../../sorting/useSortingFeaturePlugin";
import { useTreeFeaturePlugin } from "../../tree/useTreeFeaturePlugin";
import type { TreePluginApi } from "../../tree/types";
import {
  useChartsFeaturePlugin,
  type ChartData,
  type ChartsPluginApi,
} from "../useChartsFeaturePlugin";

type SalesRow = {
  id: string;
  parentId?: string;
  region?: string;
  owner: string;
  status: "active" | "paused";
  amount: number;
};

const columns: Column<SalesRow>[] = [
  { key: "region", label: "Region" },
  { key: "owner", label: "Owner" },
  { key: "status", label: "Status" },
  { key: "amount", label: "Amount" },
];

const getValue = (row: SalesRow, key: string): unknown => {
  return (row as Record<string, unknown>)[key];
};

const createGridApi = (): GridApi<SalesRow> => ({
  getRowId: (row) => row.id,
  getValue,
  updateCell: () => null,
});

const createOptions = (data: SalesRow[]): AdvancedTableProps<SalesRow> => ({
  data,
  columns,
});

const toPointMap = (data: ChartData): Map<string, number> =>
  new Map(data.points.map((point) => [point.key, point.value]));

describe("useChartsFeaturePlugin", () => {
  it("returns correct sum/count/avg aggregations and updates after data change", () => {
    const rows: SalesRow[] = [
      {
        id: "1",
        region: "NA",
        owner: "Ava",
        status: "active",
        amount: 10,
      },
      {
        id: "2",
        region: "EMEA",
        owner: "Noah",
        status: "active",
        amount: 5,
      },
      {
        id: "3",
        region: "NA",
        owner: "Liam",
        status: "paused",
        amount: 30,
      },
    ];

    const { result, rerender } = renderHook(
      ({ data }: { data: SalesRow[] }) => {
        const sortingPlugin = useSortingFeaturePlugin<SalesRow>({
          enabled: true,
          sortConfig: { key: "region", direction: "asc" },
          getValue,
        });
        const chartsPlugin = useChartsFeaturePlugin<SalesRow>({
          enabled: true,
          getValue,
        });

        return useFeaturePipeline<SalesRow>({
          data,
          columns,
          plugins: [sortingPlugin, chartsPlugin],
          options: createOptions(data),
          api: createGridApi(),
        });
      },
      {
        initialProps: { data: rows },
      },
    );

    const chartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const sumData = chartsApi.generateChartData({
      type: "bar",
      xKey: "region",
      yKey: "amount",
      aggregate: "sum",
    });
    const countData = chartsApi.generateChartData({
      type: "bar",
      xKey: "region",
      aggregate: "count",
    });
    const avgData = chartsApi.generateChartData({
      type: "line",
      xKey: "region",
      yKey: "amount",
      aggregate: "avg",
    });

    expect(sumData.totalRows).toBe(3);
    expect(toPointMap(sumData)).toEqual(
      new Map([
        ["EMEA", 5],
        ["NA", 40],
      ]),
    );
    expect(toPointMap(countData)).toEqual(
      new Map([
        ["EMEA", 1],
        ["NA", 2],
      ]),
    );
    expect(toPointMap(avgData)).toEqual(
      new Map([
        ["EMEA", 5],
        ["NA", 20],
      ]),
    );

    rerender({
      data: [
        ...rows,
        {
          id: "4",
          region: "EMEA",
          owner: "Maya",
          status: "active",
          amount: 15,
        },
      ],
    });

    const updatedApi = result.current.pluginApis.charts as ChartsPluginApi;
    const updatedSum = updatedApi.generateChartData({
      type: "bar",
      xKey: "region",
      yKey: "amount",
      aggregate: "sum",
    });
    expect(toPointMap(updatedSum)).toEqual(
      new Map([
        ["EMEA", 20],
        ["NA", 40],
      ]),
    );
  });

  it("groups by column and normalizes empty group keys", () => {
    const rows: SalesRow[] = [
      { id: "1", region: "NA", owner: "A", status: "active", amount: 10 },
      { id: "2", region: "", owner: "B", status: "active", amount: 20 },
      { id: "3", owner: "C", status: "active", amount: 30 },
    ];

    const { result } = renderHook(() => {
      const chartsPlugin = useChartsFeaturePlugin<SalesRow>({
        enabled: true,
        getValue,
      });

      return useFeaturePipeline<SalesRow>({
        data: rows,
        columns,
        plugins: [chartsPlugin],
        options: createOptions(rows),
        api: createGridApi(),
      });
    });

    const chartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const chartData = chartsApi.generateChartData({
      type: "pie",
      xKey: "region",
      aggregate: "count",
    });

    expect(chartData.points.map((point) => point.key)).toEqual(["NA", "(empty)"]);
    expect(toPointMap(chartData)).toEqual(
      new Map([
        ["NA", 1],
        ["(empty)", 2],
      ]),
    );
  });

  it("uses filtered rows when filtering plugin is active", () => {
    const rows: SalesRow[] = [
      { id: "1", region: "NA", owner: "Ava", status: "active", amount: 10 },
      { id: "2", region: "NA", owner: "Noah", status: "paused", amount: 99 },
      { id: "3", region: "EMEA", owner: "Liam", status: "active", amount: 30 },
      { id: "4", region: "EMEA", owner: "Maya", status: "paused", amount: 5 },
    ];

    const { result } = renderHook(() => {
      const filteringPlugin = useFilteringFeaturePlugin<SalesRow>({
        columnFilters: {
          status: ["active"],
        },
        globalFilter: "",
        getValue,
      });
      const chartsPlugin = useChartsFeaturePlugin<SalesRow>({
        enabled: true,
        getValue,
      });

      return useFeaturePipeline<SalesRow>({
        data: rows,
        columns,
        plugins: [filteringPlugin, chartsPlugin],
        options: createOptions(rows),
        api: createGridApi(),
      });
    });

    const chartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const chartData = chartsApi.generateChartData({
      type: "bar",
      xKey: "region",
      yKey: "amount",
      aggregate: "sum",
    });

    expect(chartData.totalRows).toBe(2);
    expect(toPointMap(chartData)).toEqual(
      new Map([
        ["NA", 10],
        ["EMEA", 30],
      ]),
    );
  });

  it("supports tree-flattened rows and updates after node expansion", () => {
    const rows: SalesRow[] = [
      {
        id: "root-na",
        region: "NA",
        owner: "Root NA",
        status: "active",
        amount: 100,
      },
      {
        id: "child-na",
        parentId: "root-na",
        region: "NA",
        owner: "Child NA",
        status: "active",
        amount: 50,
      },
      {
        id: "root-emea",
        region: "EMEA",
        owner: "Root EMEA",
        status: "active",
        amount: 80,
      },
    ];

    const { result } = renderHook(() => {
      const treePlugin = useTreeFeaturePlugin<SalesRow>({
        tree: {
          getId: (row) => row.id,
          getParentId: (row) => row.parentId,
          defaultExpanded: false,
        },
      });
      const chartsPlugin = useChartsFeaturePlugin<SalesRow>({
        enabled: true,
        getValue,
      });

      return useFeaturePipeline<SalesRow>({
        data: rows,
        columns,
        plugins: [treePlugin, chartsPlugin],
        options: createOptions(rows),
        api: createGridApi(),
      });
    });

    const initialChartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const initialData = initialChartsApi.generateChartData({
      type: "bar",
      xKey: "region",
      aggregate: "count",
    });
    expect(initialData.totalRows).toBe(2);
    expect(toPointMap(initialData)).toEqual(
      new Map([
        ["NA", 1],
        ["EMEA", 1],
      ]),
    );

    const treeApi = result.current.pluginApis.tree as TreePluginApi;
    act(() => {
      treeApi.toggleNode("root-na");
    });

    const expandedChartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const expandedData = expandedChartsApi.generateChartData({
      type: "bar",
      xKey: "region",
      aggregate: "count",
    });
    expect(expandedData.totalRows).toBe(3);
    expect(toPointMap(expandedData)).toEqual(
      new Map([
        ["NA", 2],
        ["EMEA", 1],
      ]),
    );
  });

  it("returns empty chart data for empty datasets", () => {
    const { result } = renderHook(() => {
      const chartsPlugin = useChartsFeaturePlugin<SalesRow>({
        enabled: true,
        getValue,
      });

      return useFeaturePipeline<SalesRow>({
        data: [],
        columns,
        plugins: [chartsPlugin],
        options: createOptions([]),
        api: createGridApi(),
      });
    });

    const chartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const chartData = chartsApi.generateChartData({
      type: "pie",
      xKey: "region",
      aggregate: "count",
    });

    expect(chartData.totalRows).toBe(0);
    expect(chartData.points).toEqual([]);
  });

  it("handles large datasets within pragmatic runtime bounds", () => {
    const largeData: SalesRow[] = Array.from({ length: 50000 }, (_, index) => {
      return {
        id: `row-${index}`,
        region: `region-${index % 20}`,
        owner: `Owner ${index % 200}`,
        status: index % 2 === 0 ? "active" : "paused",
        amount: (index % 100) + 1,
      };
    });

    const { result } = renderHook(() => {
      const chartsPlugin = useChartsFeaturePlugin<SalesRow>({
        enabled: true,
        getValue,
      });

      return useFeaturePipeline<SalesRow>({
        data: largeData,
        columns,
        plugins: [chartsPlugin],
        options: createOptions(largeData),
        api: createGridApi(),
      });
    });

    const now =
      typeof performance !== "undefined" ? () => performance.now() : Date.now;
    const chartsApi = result.current.pluginApis.charts as ChartsPluginApi;
    const start = now();
    const data = chartsApi.generateChartData({
      type: "line",
      xKey: "region",
      yKey: "amount",
      aggregate: "sum",
    });
    const durationMs = now() - start;

    expect(data.totalRows).toBe(50000);
    expect(data.points.length).toBe(20);
    expect(durationMs).toBeLessThan(2500);
  });
});
