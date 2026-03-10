import type { GridColumnDefinition, GridRow } from "../grid/columnManager";

export type Quarter = "Q1" | "Q2" | "Q3" | "Q4";

export type AnalyticsRow = GridRow & {
  id: number;
  customer: string;
  country: string;
  region: string;
  segment: "Enterprise" | "Mid-Market" | "SMB";
  product: "Platform" | "Payments" | "AI Assistant" | "Security";
  channel: "Direct" | "Partner" | "Self-Serve";
  revenue: number;
  cost: number;
  profit: number;
  orders: number;
  quarter: Quarter;
  year: number;
};

export const analyticsColumns: GridColumnDefinition[] = [
  { key: "customer", label: "Customer", sortable: true, resizable: true },
  { key: "country", label: "Country", sortable: true, resizable: true },
  { key: "region", label: "Region", sortable: true, resizable: true },
  { key: "segment", label: "Segment", sortable: true, resizable: true },
  { key: "product", label: "Product", sortable: true, resizable: true },
  { key: "channel", label: "Channel", sortable: true, resizable: true },
  { key: "year", label: "Year", sortable: true, resizable: true },
  { key: "quarter", label: "Quarter", sortable: true, resizable: true },
  { key: "orders", label: "Orders", sortable: true, resizable: true },
  { key: "revenue", label: "Revenue", sortable: true, resizable: true },
  { key: "cost", label: "Cost", sortable: true, resizable: true },
  { key: "profit", label: "Profit", sortable: true, resizable: true },
];

type CustomerProfile = {
  customer: string;
  country: string;
  region: string;
  segment: AnalyticsRow["segment"];
};

const customerProfiles: CustomerProfile[] = [
  { customer: "Acme Corp", country: "USA", region: "North America", segment: "Enterprise" },
  { customer: "Northwind", country: "Germany", region: "Europe", segment: "Mid-Market" },
  { customer: "Nova Retail", country: "India", region: "APAC", segment: "SMB" },
  { customer: "Bluefin Labs", country: "UK", region: "Europe", segment: "Enterprise" },
  { customer: "Summit Health", country: "USA", region: "North America", segment: "Enterprise" },
  { customer: "Polar AI", country: "Japan", region: "APAC", segment: "Mid-Market" },
  { customer: "Delta Systems", country: "Canada", region: "North America", segment: "SMB" },
  { customer: "Atlas Foods", country: "Germany", region: "Europe", segment: "SMB" },
  { customer: "Skylane Tech", country: "India", region: "APAC", segment: "Enterprise" },
  { customer: "Echo Logistics", country: "USA", region: "North America", segment: "Mid-Market" },
  { customer: "Vertex Mobility", country: "UK", region: "Europe", segment: "Mid-Market" },
  { customer: "Cobalt Cloud", country: "Canada", region: "North America", segment: "Enterprise" },
];

const products: AnalyticsRow["product"][] = [
  "Platform",
  "Payments",
  "AI Assistant",
  "Security",
];

const channels: AnalyticsRow["channel"][] = ["Direct", "Partner", "Self-Serve"];
const quarters: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];
const years = [2024, 2025, 2026] as const;

const productMultiplier: Record<AnalyticsRow["product"], number> = {
  Platform: 1.0,
  Payments: 1.12,
  "AI Assistant": 1.34,
  Security: 1.09,
};

const segmentCostRatio: Record<AnalyticsRow["segment"], number> = {
  Enterprise: 0.63,
  "Mid-Market": 0.58,
  SMB: 0.5,
};

const quarterMultiplier: Record<Quarter, number> = {
  Q1: 0.92,
  Q2: 1.01,
  Q3: 1.26,
  Q4: 1.14,
};

const countryMultiplier: Record<string, number> = {
  USA: 1.24,
  Germany: 1.08,
  India: 0.9,
  UK: 1.05,
  Canada: 0.97,
  Japan: 1.07,
};

const channelRevenueMultiplier: Record<AnalyticsRow["channel"], number> = {
  Direct: 1.07,
  Partner: 0.98,
  "Self-Serve": 0.9,
};

const stableNoise = (index: number, seed: number): number => {
  const value = (index * seed * 37) % 23;
  return (value - 11) * 170;
};

const yearTrend = (year: number): number => {
  if (year === 2026) return 1.2;
  if (year === 2025) return 1.09;
  return 1.0;
};

export const createAnalyticsDataset = (rows = 260): AnalyticsRow[] => {
  const dataset: AnalyticsRow[] = [];

  for (let index = 0; index < rows; index += 1) {
    const profile = customerProfiles[index % customerProfiles.length];
    const product = products[(index * 3 + Math.floor(index / 8)) % products.length];
    const channel = channels[(index * 5 + Math.floor(index / 11)) % channels.length];
    const quarter = quarters[(index * 7 + Math.floor(index / 6)) % quarters.length];
    const year = years[(index * 11 + Math.floor(index / 9)) % years.length];

    const baseRevenue = 9800 + ((index * 53) % 7600);
    const demandFactor = channelRevenueMultiplier[channel];

    let revenue = Math.round(
      baseRevenue *
        yearTrend(year) *
        quarterMultiplier[quarter] *
        productMultiplier[product] *
        (countryMultiplier[profile.country] ?? 1) *
        demandFactor +
        stableNoise(index, 17),
    );

    if (index % 57 === 0) revenue = Math.round(revenue * 1.82);
    if (index % 83 === 0) revenue = Math.round(revenue * 0.54);

    const cost = Math.round(
      revenue *
        segmentCostRatio[profile.segment] *
        (channel === "Partner" ? 1.08 : channel === "Self-Serve" ? 0.9 : 1),
    );
    const profit = revenue - cost;

    const quarterIndex = quarters.indexOf(quarter);
    const orders =
      6 + ((index * 13 + year + quarterIndex * 5 + products.indexOf(product) * 3) % 52);

    dataset.push({
      id: 10_000 + index,
      customer: profile.customer,
      country: profile.country,
      region: profile.region,
      segment: profile.segment,
      product,
      channel,
      revenue,
      cost,
      profit,
      orders,
      quarter,
      year,
    });
  }

  return dataset;
};

export const demoPromptSets = {
  generic: [
    "Top 10 customers by revenue",
    "Revenue by country",
    "Show profit by channel",
    "Only for Q3",
    "Only for USA",
    "Sort by profit desc",
    "Revenue > 25000 and orders >= 20",
    "Show 20",
  ],
  complex: [
    "Top 5 countries by sum(profit) for Q3 in 2026",
    "Group by segment and show average revenue",
    "Show profit by channel for Enterprise customers",
    "Top 8 customers by profit only for Q4 in 2026",
    "Compare revenue by product for USA in Q4",
    "Revenue by region for 2026",
    "Group by product and show sum revenue",
    "Where channel equals Partner and revenue > 30000",
    "Bottom 6 countries by sum(revenue) for Q1",
  ],
  followUps: [
    "Top countries by revenue",
    "Only for Q3",
    "Only for Enterprise customers",
    "And only for 2026",
    "Now sort by profit desc",
  ],
  chartIdeas: [
    "Show revenue by country as a bar chart",
    "Revenue by quarter as a line chart",
    "Revenue trend graph by quarter",
    "Profit by channel as a pie chart",
    "Orders by segment as a scatter chart",
    "Orders by quarter as an area chart",
  ],
};
