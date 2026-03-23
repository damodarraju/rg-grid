import type {
  AdvancedTableProps as RGGridProps,
  Column,
} from "@/components/advancedTable";
import { AIGridExperience } from "@/components/AIGridExperience";
import { DEMO_DATA } from "@/data/demoData";

type AnyRow = Record<string, unknown>;

const columns: Column<AnyRow>[] = [
  { key: "id", label: "ID", width: 64, align: "center", sortable: true },
  {
    key: "company",
    label: "Company",
    sortable: true,
    showFilter: true,
    width: 220,
  },
  {
    key: "region",
    label: "Region",
    sortable: true,
    showFilter: true,
    width: 110,
  },
  {
    key: "country",
    label: "Country",
    sortable: true,
    showFilter: true,
    width: 130,
  },
  {
    key: "industry",
    label: "Industry",
    sortable: true,
    showFilter: true,
    width: 140,
  },
  {
    key: "owner",
    label: "Owner",
    sortable: true,
    showFilter: true,
    width: 150,
  },
  {
    key: "plan",
    label: "Plan",
    sortable: true,
    showFilter: true,
    width: 110,
    render: (value: unknown) => {
      if (!value) return null;
      const styles: Record<string, string> = {
        starter: "bg-slate-100 text-slate-700",
        growth: "bg-sky-100 text-sky-700",
        enterprise: "bg-emerald-100 text-emerald-700",
      };
      const display = String(value);
      return (
        <span
          className={`inline-flex rounded-sm px-2 py-0.5 text-xs font-semibold ${styles[display] ?? "bg-slate-100 text-slate-700"}`}
        >
          {display}
        </span>
      );
    },
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    showFilter: true,
    width: 110,
    render: (value: unknown) => {
      if (!value) return null;
      const styles: Record<string, string> = {
        active: "bg-emerald-100 text-emerald-700",
        trial: "bg-amber-100 text-amber-700",
        paused: "bg-slate-100 text-slate-600",
        churned: "bg-rose-100 text-rose-700",
      };
      const display = String(value);
      return (
        <span
          className={`inline-flex rounded-sm px-2 py-0.5 text-xs font-semibold ${styles[display] ?? "bg-slate-100 text-slate-700"}`}
        >
          {display}
        </span>
      );
    },
  },
  {
    key: "health",
    label: "Health",
    sortable: true,
    showFilter: true,
    width: 116,
    render: (value: unknown) => {
      if (!value) return null;
      const icons: Record<string, string> = {
        good: "●",
        "at-risk": "◑",
        critical: "○",
      };
      const styles: Record<string, string> = {
        good: "text-emerald-700",
        "at-risk": "text-amber-600",
        critical: "text-rose-700",
      };
      const display = String(value);
      return (
        <span
          className={`text-xs font-semibold ${styles[display] ?? "text-slate-600"}`}
        >
          {icons[display] ?? "●"} {display}
        </span>
      );
    },
  },
  {
    key: "mrr",
    label: "MRR",
    sortable: true,
    align: "right",
    width: 120,
    render: (value: unknown) => {
      const n = Number(value);
      if (!value && value !== 0) return "-";
      if (Number.isNaN(n)) return "-";
      return `$${n.toLocaleString()}`;
    },
  },
  {
    key: "arr",
    label: "ARR",
    sortable: true,
    align: "right",
    width: 132,
    render: (value: unknown) => {
      const n = Number(value);
      if (!value && value !== 0) return "-";
      if (Number.isNaN(n)) return "-";
      return `$${n.toLocaleString()}`;
    },
  },
  { key: "seats", label: "Seats", sortable: true, align: "right", width: 86 },
  {
    key: "nps",
    label: "NPS",
    sortable: true,
    align: "right",
    width: 80,
    render: (value: unknown) => {
      if (value === null || value === undefined || value === "") return "-";
      const n = Number(value);
      if (Number.isNaN(n)) return "-";
      const color =
        n >= 30 ? "text-emerald-700" : n >= 0 ? "text-amber-600" : "text-rose-700";
      return <span className={`font-semibold ${color}`}>{n}</span>;
    },
  },
  {
    key: "joinedYear",
    label: "Since",
    sortable: true,
    align: "center",
    width: 90,
  },
];

const baseProps: Partial<RGGridProps<AnyRow>> = {
  defaultPageSize: 25,
  sortable: true,
  resizable: true,
  pagination: true,
  theme: "light",
  showThemeSwitch: false,
  maxBodyHeight: "min(520px, calc(100svh - 360px))",
  getRowId: (row, index) => (typeof row.id === "number" ? row.id : index),
};

export default function AIGridDemoPage() {
  return (
    <AIGridExperience
      data={DEMO_DATA as unknown as AnyRow[]}
      columns={columns}
      baseProps={baseProps}
      header={{
        eyebrow: "AI Demo",
        title: "Revenue Intelligence Grid",
        description:
          "Use natural language to transform the grid, generate insights, and apply rule suggestions. Prompt deck and stats are generated automatically from your dataset.",
        badgeTitle: "Demo Ready",
        badgeDescription:
          "Sorting, grouping, filtering, rule flags, insights, and column reorder",
      }}
    />
  );
}
