import type { Column } from "../components/advancedTable";

export type CustomerRow = {
  id: number;
  customer: string;
  country: string;
  revenue: number;
  orders: number;
  date: string;
};

export const customerColumns: Column<CustomerRow>[] = [
  { key: "customer", label: "Customer", sortable: true, showFilter: true },
  { key: "country", label: "Country", sortable: true, showFilter: true },
  { key: "revenue", label: "Revenue", sortable: true, align: "right" },
  { key: "orders", label: "Orders", sortable: true, align: "right" },
  { key: "date", label: "Date", sortable: true, showFilter: true },
];

const SEED_CUSTOMERS: CustomerRow[] = [
  {
    id: 1,
    customer: "ACME Corp",
    country: "Germany",
    revenue: 120000,
    orders: 40,
    date: "2024-01-02",
  },
  {
    id: 2,
    customer: "Globex",
    country: "USA",
    revenue: 95000,
    orders: 28,
    date: "2024-02-10",
  },
  {
    id: 3,
    customer: "Initech",
    country: "Germany",
    revenue: 87000,
    orders: 35,
    date: "2024-03-14",
  },
  {
    id: 4,
    customer: "Umbrella",
    country: "UK",
    revenue: 143000,
    orders: 52,
    date: "2024-01-21",
  },
];

const COUNTRY_OPTIONS = [
  "Germany",
  "USA",
  "UK",
  "France",
  "India",
  "Japan",
  "Canada",
  "Brazil",
  "Australia",
  "Netherlands",
];

const CUSTOMER_PREFIXES = [
  "Northwind",
  "Vertex",
  "Nexus",
  "Pioneer",
  "Atlas",
  "Nimbus",
  "Bluepeak",
  "Altair",
  "Helios",
  "Ironclad",
];

const CUSTOMER_SUFFIXES = [
  "Industries",
  "Systems",
  "Holdings",
  "Labs",
  "Works",
  "Partners",
  "Logistics",
  "Digital",
  "Retail",
  "Foods",
];

export const createCustomerDataset = (count: number): CustomerRow[] => {
  const rows: CustomerRow[] = [...SEED_CUSTOMERS];
  let seed = 739391;

  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };

  while (rows.length < count) {
    const id = rows.length + 1;
    const country =
      COUNTRY_OPTIONS[Math.floor(random() * COUNTRY_OPTIONS.length)];
    const prefix =
      CUSTOMER_PREFIXES[Math.floor(random() * CUSTOMER_PREFIXES.length)];
    const suffix =
      CUSTOMER_SUFFIXES[Math.floor(random() * CUSTOMER_SUFFIXES.length)];
    const revenue = Math.round((7000 + random() * 190000) / 100) * 100;
    const orders = Math.max(1, Math.round(revenue / (2200 + random() * 4500)));
    const month = Math.floor(random() * 12);
    const day = 1 + Math.floor(random() * 28);
    const date = new Date(Date.UTC(2024, month, day))
      .toISOString()
      .slice(0, 10);

    rows.push({
      id,
      customer: `${prefix} ${suffix} ${id}`,
      country,
      revenue,
      orders,
      date,
    });
  }

  return rows;
};

