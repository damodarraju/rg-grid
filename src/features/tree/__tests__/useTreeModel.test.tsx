import { act, renderHook, waitFor } from "@testing-library/react";
import type { CoreRow } from "../../../plugins/types";
import { useTreeModel } from "../useTreeModel";

type Employee = {
  id: string;
  name: string;
  managerId?: string;
};

type AlbumNode = {
  id: string;
  title: string;
  tracks?: AlbumNode[];
};

const toCoreRows = <T,>(rows: T[], getId: (row: T, index: number) => string): CoreRow<T>[] =>
  rows.map((row, index) => ({
    id: getId(row, index),
    original: row,
    meta: { index },
  }));

describe("useTreeModel", () => {
  it("builds flat parent-child hierarchy and preserves depth metadata", () => {
    const employees: Employee[] = [
      { id: "ceo", name: "CEO" },
      { id: "cto", name: "CTO", managerId: "ceo" },
      { id: "cfo", name: "CFO", managerId: "ceo" },
      { id: "eng-1", name: "Engineer", managerId: "cto" },
    ];

    const rows = toCoreRows(employees, (row) => row.id);
    const { result } = renderHook(() =>
      useTreeModel({
        rows,
        config: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: false,
        },
      }),
    );

    expect(result.current.flattenedRows.map((row) => row.id)).toEqual(["ceo"]);
    expect(result.current.flattenedRows[0].meta.depth).toBe(0);
    expect(result.current.flattenedRows[0].meta.hasChildren).toBe(true);
    expect(result.current.flattenedRows[0].meta.expanded).toBe(false);

    act(() => {
      result.current.toggleNode("ceo");
    });

    expect(result.current.flattenedRows.map((row) => row.id)).toEqual([
      "ceo",
      "cto",
      "cfo",
    ]);
    expect(result.current.flattenedRows[1].meta.depth).toBe(1);

    act(() => {
      result.current.toggleNode("cto");
    });

    expect(result.current.flattenedRows.map((row) => row.id)).toEqual([
      "ceo",
      "cto",
      "eng-1",
      "cfo",
    ]);
    expect(result.current.flattenedRows[2].meta.depth).toBe(2);
  });

  it("builds nested hierarchy from childrenKey", () => {
    const albums: AlbumNode[] = [
      {
        id: "album-1",
        title: "Album A",
        tracks: [
          { id: "track-1", title: "Track 1" },
          { id: "track-2", title: "Track 2" },
        ],
      },
      {
        id: "album-2",
        title: "Album B",
        tracks: [{ id: "track-3", title: "Track 3" }],
      },
    ];

    const rows = toCoreRows(albums, (row) => row.id);
    const { result } = renderHook(() =>
      useTreeModel({
        rows,
        config: {
          childrenKey: "tracks",
          getId: (row) => row.id,
          defaultExpanded: true,
        },
      }),
    );

    expect(result.current.flattenedRows.map((row) => row.id)).toEqual([
      "album-1",
      "track-1",
      "track-2",
      "album-2",
      "track-3",
    ]);
    expect(result.current.flattenedRows[0].meta.depth).toBe(0);
    expect(result.current.flattenedRows[1].meta.depth).toBe(1);
  });

  it("supports expandAll and collapseAll deterministically", () => {
    const rows = toCoreRows<Employee>(
      [
        { id: "ceo", name: "CEO" },
        { id: "cto", name: "CTO", managerId: "ceo" },
        { id: "eng", name: "Engineer", managerId: "cto" },
      ],
      (row) => row.id,
    );

    const { result } = renderHook(() =>
      useTreeModel({
        rows,
        config: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: false,
        },
      }),
    );

    expect(result.current.flattenedRows.map((row) => row.id)).toEqual(["ceo"]);

    act(() => {
      result.current.expandAll();
    });
    expect(result.current.flattenedRows.map((row) => row.id)).toEqual([
      "ceo",
      "cto",
      "eng",
    ]);

    act(() => {
      result.current.collapseAll();
    });
    expect(result.current.flattenedRows.map((row) => row.id)).toEqual(["ceo"]);
  });

  it("injects async loaded children on expand when lazyLoadChildren is configured", async () => {
    const rows = toCoreRows<Employee>([{ id: "ceo", name: "CEO" }], (row) => row.id);
    const lazyLoadChildren = jest.fn(async () => {
      return [
        { id: "cto", name: "CTO", managerId: "ceo" },
        { id: "cfo", name: "CFO", managerId: "ceo" },
      ];
    });

    const { result } = renderHook(() =>
      useTreeModel({
        rows,
        config: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: false,
          lazyLoadChildren,
        },
      }),
    );

    act(() => {
      result.current.toggleNode("ceo");
    });

    await waitFor(() => {
      expect(result.current.flattenedRows.map((row) => row.id)).toEqual([
        "ceo",
        "cto",
        "cfo",
      ]);
    });
    expect(lazyLoadChildren).toHaveBeenCalledTimes(1);
  });

  it("handles circular references, missing parents, duplicate ids, and deep nesting", () => {
    const circularRows = toCoreRows<Employee>(
      [
        { id: "a", name: "A", managerId: "b" },
        { id: "b", name: "B", managerId: "a" },
        { id: "c", name: "C", managerId: "missing" },
        { id: "a", name: "Duplicate A" },
      ],
      (row, index) => `${row.id}-${index}`,
    );

    const circularModel = renderHook(() =>
      useTreeModel({
        rows: circularRows,
        config: {
          getId: (row) => row.id,
          getParentId: (row) => row.managerId,
          defaultExpanded: true,
        },
      }),
    );

    const flattenedIds = circularModel.result.current.flattenedRows.map((row) =>
      String(row.id),
    );
    expect(new Set(flattenedIds).size).toBe(flattenedIds.length);
    expect(flattenedIds.some((id) => id.includes("__dup1"))).toBe(true);

    const deepNestedRows = toCoreRows<AlbumNode>(
      [
        {
          id: "root",
          title: "root",
          tracks: [
            {
              id: "level-1",
              title: "level-1",
              tracks: [
                {
                  id: "level-2",
                  title: "level-2",
                  tracks: [
                    {
                      id: "level-3",
                      title: "level-3",
                      tracks: [
                        {
                          id: "level-4",
                          title: "level-4",
                          tracks: [{ id: "level-5", title: "level-5" }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      (row) => row.id,
    );

    const deepModel = renderHook(() =>
      useTreeModel({
        rows: deepNestedRows,
        config: {
          childrenKey: "tracks",
          getId: (row) => row.id,
          defaultExpanded: true,
        },
      }),
    );

    const deepestRow =
      deepModel.result.current.flattenedRows[
        deepModel.result.current.flattenedRows.length - 1
      ];
    expect(deepestRow.id).toBe("level-5");
    expect(deepestRow.meta.depth).toBe(5);
    expect(deepestRow.meta.hasChildren).toBe(false);
    expect(typeof deepestRow.meta.expanded).toBe("boolean");
  });
});
