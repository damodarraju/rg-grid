import type {
  AdvancedTableProps as RGGridProps,
  Column,
} from "@/components/advancedTable";
import { AIEnhancedGrid } from "@/components/AIEnhancedGrid";

type Account = {
  id: number;
  company: string;
  region: string;
  owner: string;
  mrr: number;
  status: "draft" | "review" | "approved" | "rejected";
};

const columns: Column<Account>[] = [
  { key: "id", label: "ID", width: 80, align: "center", sortable: true },
  { key: "company", label: "Company", sortable: true, showFilter: true },
  { key: "region", label: "Region", sortable: true, showFilter: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "mrr", label: "MRR", sortable: true, align: "right" },
  { key: "status", label: "Status", sortable: true, showFilter: true },
];

const data: Account[] = [
  {
    id: 1,
    company: "Northwind",
    region: "APAC",
    owner: "Ava",
    mrr: 12000,
    status: "review",
  },
  {
    id: 2,
    company: "Nimbus",
    region: "EMEA",
    owner: "Noah",
    mrr: 800,
    status: "draft",
  },
  {
    id: 3,
    company: "Stratos",
    region: "APAC",
    owner: "Priya",
    mrr: 34000,
    status: "approved",
  },
  {
    id: 4,
    company: "Vortex",
    region: "Americas",
    owner: "Leo",
    mrr: 500,
    status: "rejected",
  },
  {
    id: 5,
    company: "Cirrus",
    region: "EMEA",
    owner: "Sofia",
    mrr: 9200,
    status: "approved",
  },
];

const baseProps: Partial<RGGridProps<Account>> = {
  defaultPageSize: 10,
  sortable: true,
  resizable: true,
  pagination: true,
  getRowId: (row) => row.id,
  storageKey: "rg-grid-ai-demo",
};

export default function AIGridPage() {
  return (
    <main className="h-screen bg-slate-100 p-4">
      <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
        Try: <code>group by region</code>, <code>highlight mrr &lt; 1000 in red</code>,{" "}
        <code>sort by mrr descending</code>, <code>show only approved status</code>,{" "}
        <code>set workflow: draft → review → approved</code>, <code>reset</code>.
      </div>
      <AIEnhancedGrid data={data} columns={columns} baseProps={baseProps} />
    </main>
  );
}
