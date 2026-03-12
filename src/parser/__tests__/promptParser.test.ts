import { parsePrompt } from "../promptParser";
import type { GridSchema } from "../../types/nlq";

const schema: GridSchema = {
  columns: [
    { key: "customer", type: "string" },
    { key: "country", type: "string" },
    { key: "revenue", type: "number" },
    { key: "orders", type: "number" },
    { key: "date", type: "date" },
  ],
};

describe("parsePrompt", () => {
  it("parses top queries into sort + limit", () => {
    const result = parsePrompt("Top 5 customers by revenue", schema);
    expect(result).not.toBeNull();

    expect(result?.actions).toEqual([
      { type: "sort", column: "revenue", direction: "desc" },
      { type: "limit", count: 5 },
    ]);
  });

  it("parses country filters using 'from'", () => {
    const result = parsePrompt("Customers from Germany", schema);
    expect(result).not.toBeNull();

    expect(result?.actions).toEqual([
      {
        type: "filter",
        column: "country",
        operator: "equals",
        value: "Germany",
      },
    ]);
  });

  it("parses numeric comparisons with >= and <=", () => {
    const result = parsePrompt("Revenue >= 10000 and Orders <= 5", schema);
    expect(result).not.toBeNull();

    expect(result?.actions).toEqual(
      expect.arrayContaining([
        {
          type: "filter",
          column: "revenue",
          operator: ">=",
          value: 10000,
        },
        {
          type: "filter",
          column: "orders",
          operator: "<=",
          value: 5,
        },
      ]),
    );
  });

  it("parses multi-column grouping", () => {
    const result = parsePrompt("Group by country then customer", schema);
    expect(result).not.toBeNull();

    expect(result?.actions).toEqual([
      {
        type: "group",
        columns: ["country", "customer"],
      },
    ]);
  });

  it("parses grouped aggregations", () => {
    const result = parsePrompt("Total revenue by country", schema);
    expect(result).not.toBeNull();

    expect(result?.actions).toEqual([
      { type: "group", columns: ["country"] },
      { type: "aggregate", column: "revenue", fn: "sum", groupBy: "country" },
    ]);
  });

  it("parses limit prompts", () => {
    const result = parsePrompt("Show 20", schema);
    expect(result).not.toBeNull();

    expect(result?.actions).toEqual([{ type: "limit", count: 20 }]);
  });
});
