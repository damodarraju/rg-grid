import { useRef, useState } from "react";
import AdvancedTable, {
  Column,
  type RGGridHandle,
} from "@/components/advancedTable";
import type { Rule } from "@/hooks/useGridRules";
import type { AuditLog } from "@/hooks/useAuditTrail";

type Account = {
  id: number;
  company: string;
  domain: string;
  owner: string;
  plan: "Starter" | "Pro" | "Enterprise";
  seats: number;
  mrr: number;
  renewal: string;
  status: "Healthy" | "At Risk" | "Churned";
  region: "NA" | "EMEA" | "APAC";
};

type WorkflowRequest = {
  id: number;
  request: string;
  owner: string;
  department: "Finance" | "Security" | "IT" | "Operations" | "Legal";
  budget: number;
  priority: "Low" | "Medium" | "High";
  status: "draft" | "review" | "approved" | "rejected";
  updated: string;
};

const SAMPLE_DATA: Account[] = [
  {
    id: 1001,
    company: "Northwind Logistics",
    domain: "northwind.io",
    owner: "Ava Patel",
    plan: "Enterprise",
    seats: 240,
    mrr: 12400,
    renewal: "2026-04-12",
    status: "Healthy",
    region: "NA",
  },
  {
    id: 1002,
    company: "Nimbus Health",
    domain: "nimbushealth.com",
    owner: "Noah Kim",
    plan: "Pro",
    seats: 85,
    mrr: 5200,
    renewal: "2026-03-12",
    status: "At Risk",
    region: "EMEA",
  },
  {
    id: 1003,
    company: "Orion Retail",
    domain: "orion-retail",
    owner: "Liam Chen",
    plan: "Starter",
    seats: 68,
    mrr: 0,
    renewal: "2026-03-02",
    status: "Healthy",
    region: "APAC",
  },
  {
    id: 1004,
    company: "Meridian Finance",
    domain: "meridianfinance.com",
    owner: "Sophia Reyes",
    plan: "Enterprise",
    seats: 420,
    mrr: 18900,
    renewal: "2026-09-30",
    status: "Healthy",
    region: "NA",
  },
  {
    id: 1005,
    company: "Pinecone Media",
    domain: "pineconemedia.com",
    owner: "Ethan Brooks",
    plan: "Starter",
    seats: 15,
    mrr: 450,
    renewal: "2026-02-18",
    status: "At Risk",
    region: "NA",
  },
  {
    id: 1006,
    company: "Skyline Energy",
    domain: "skyline-energy.com",
    owner: "Olivia Carter",
    plan: "Pro",
    seats: 120,
    mrr: 6400,
    renewal: "2026-05-18",
    status: "Healthy",
    region: "EMEA",
  },
  {
    id: 1007,
    company: "Harbor Labs",
    domain: "harborlabs.ai",
    owner: "Emma Singh",
    plan: "Starter",
    seats: 52,
    mrr: 900,
    renewal: "2026-03-08",
    status: "Healthy",
    region: "NA",
  },
  {
    id: 1008,
    company: "Aurora Foods",
    domain: "aurorafoods.com",
    owner: "William Park",
    plan: "Pro",
    seats: 35,
    mrr: 2100,
    renewal: "2026-02-10",
    status: "At Risk",
    region: "EMEA",
  },
  {
    id: 1009,
    company: "Cedar Robotics",
    domain: "cedar-robotics.com",
    owner: "Mia Novak",
    plan: "Enterprise",
    seats: 180,
    mrr: 980,
    renewal: "2026-06-01",
    status: "Healthy",
    region: "APAC",
  },
  {
    id: 1010,
    company: "Glacier Travel",
    domain: "glaciertravel.com",
    owner: "Lucas Kim",
    plan: "Pro",
    seats: 60,
    mrr: 3600,
    renewal: "2026-03-25",
    status: "At Risk",
    region: "NA",
  },
  {
    id: 1011,
    company: "Prism Analytics",
    domain: "prism-analytics.io",
    owner: "Zoe Ramirez",
    plan: "Enterprise",
    seats: 600,
    mrr: 24000,
    renewal: "2026-12-01",
    status: "Healthy",
    region: "NA",
  },
  {
    id: 1012,
    company: "Redwood Telecom",
    domain: "redwood-telecom.com",
    owner: "Elijah Scott",
    plan: "Pro",
    seats: 90,
    mrr: 5800,
    renewal: "2026-04-28",
    status: "Healthy",
    region: "EMEA",
  },
  {
    id: 1013,
    company: "Vaulted Security",
    domain: "fraudlabs.io",
    owner: "Nora Bennett",
    plan: "Enterprise",
    seats: 220,
    mrr: 14000,
    renewal: "2026-03-05",
    status: "At Risk",
    region: "NA",
  },
  {
    id: 1014,
    company: "Beacon Mobility",
    domain: "beaconmobility.com",
    owner: "James Reed",
    plan: "Starter",
    seats: 8,
    mrr: 0,
    renewal: "2026-08-15",
    status: "Healthy",
    region: "APAC",
  },
  {
    id: 1015,
    company: "Summit Commerce",
    domain: "summitcommerce.com",
    owner: "Ava Patel",
    plan: "Pro",
    seats: 160,
    mrr: 7800,
    renewal: "2026-03-20",
    status: "Healthy",
    region: "NA",
  },
  {
    id: 1016,
    company: "Zephyr Cloud",
    domain: "zephyrcloud.dev",
    owner: "Harper Miles",
    plan: "Enterprise",
    seats: 310,
    mrr: 15600,
    renewal: "2026-02-26",
    status: "Churned",
    region: "NA",
  },
  {
    id: 1017,
    company: "Quanta Devices",
    domain: "quanta.devices",
    owner: "Leo Park",
    plan: "Pro",
    seats: 45,
    mrr: 3200,
    renewal: "2026-05-02",
    status: "Healthy",
    region: "APAC",
  },
  {
    id: 1018,
    company: "Bluewave Maritime",
    domain: "bluewave.io",
    owner: "Isla Grant",
    plan: "Starter",
    seats: 70,
    mrr: 1300,
    renewal: "2026-03-29",
    status: "At Risk",
    region: "EMEA",
  },
];

const WORKFLOW_DATA: WorkflowRequest[] = [
  {
    id: 3201,
    request: "Vendor onboarding: Orion Cloud",
    owner: "Sienna Moore",
    department: "Security",
    budget: 18000,
    priority: "High",
    status: "review",
    updated: "2026-02-18",
  },
  {
    id: 3202,
    request: "Quarterly budget reforecast",
    owner: "Ethan Park",
    department: "Finance",
    budget: 42000,
    priority: "Medium",
    status: "draft",
    updated: "2026-02-21",
  },
  {
    id: 3203,
    request: "SOC2 tooling renewal",
    owner: "Maya Ortiz",
    department: "Security",
    budget: 9600,
    priority: "High",
    status: "approved",
    updated: "2026-02-12",
  },
  {
    id: 3204,
    request: "Data warehouse upgrade",
    owner: "Leo Tan",
    department: "IT",
    budget: 24000,
    priority: "Medium",
    status: "review",
    updated: "2026-02-24",
  },
  {
    id: 3205,
    request: "Contract exception: Nimbus Health",
    owner: "Priya Nair",
    department: "Legal",
    budget: 5200,
    priority: "Low",
    status: "rejected",
    updated: "2026-02-05",
  },
  {
    id: 3206,
    request: "APAC support coverage",
    owner: "Victor Ramos",
    department: "Operations",
    budget: 15000,
    priority: "High",
    status: "review",
    updated: "2026-02-26",
  },
  {
    id: 3207,
    request: "CRM vendor consolidation",
    owner: "Alina Gupta",
    department: "Operations",
    budget: 11000,
    priority: "Medium",
    status: "draft",
    updated: "2026-02-17",
  },
  {
    id: 3208,
    request: "Pen-test engagement",
    owner: "Haruto Sato",
    department: "Security",
    budget: 7800,
    priority: "High",
    status: "approved",
    updated: "2026-02-10",
  },
  {
    id: 3209,
    request: "Billing automation project",
    owner: "Elena Rossi",
    department: "Finance",
    budget: 13500,
    priority: "Medium",
    status: "review",
    updated: "2026-02-20",
  },
  {
    id: 3210,
    request: "Legal review: EMEA reseller",
    owner: "Jonas Weber",
    department: "Legal",
    budget: 6100,
    priority: "Low",
    status: "draft",
    updated: "2026-02-25",
  },
];

const STATUS_STYLES: Record<Account["status"], string> = {
  Healthy: "bg-green-50 text-green-700 border border-green-200",
  "At Risk": "bg-amber-50 text-amber-700 border border-amber-200",
  Churned: "bg-red-50 text-red-700 border border-red-200",
};

const PLAN_STYLES: Record<Account["plan"], string> = {
  Starter: "bg-slate-50 text-slate-700 border border-slate-200",
  Pro: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  Enterprise: "bg-purple-50 text-purple-700 border border-purple-200",
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);

const toDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (value: string) => {
  const date = toDate(value);
  if (!date) return "-";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
};

const daysUntil = (value: string) => {
  const date = toDate(value);
  if (!date) return null;
  const diff = date.getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

const formatTimestamp = (timestamp: number) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));

const BASE_COLUMNS: Column<Account>[] = [
  { key: "id", label: "ID", sortable: true, width: 70, align: "center" },
  { key: "company", label: "Company", sortable: true },
  { key: "domain", label: "Domain", sortable: true },
  { key: "owner", label: "Owner", sortable: true },
  {
    key: "plan",
    label: "Plan",
    sortable: true,
    showFilter: true,
    render: (value) => (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${PLAN_STYLES[value as Account["plan"]]}`}
      >
        {value as string}
      </span>
    ),
  },
  { key: "seats", label: "Seats", sortable: true },
  {
    key: "mrr",
    label: "MRR",
    sortable: true,
    render: (value) => formatCurrency(Number(value)),
  },
  {
    key: "renewal",
    label: "Renewal",
    sortable: true,
    render: (value) => formatDate(String(value)),
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    showFilter: true,
    render: (value) => (
      <span
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[value as Account["status"]]}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            value === "Healthy"
              ? "bg-green-500"
              : value === "At Risk"
                ? "bg-amber-500"
                : "bg-red-500"
          }`}
        />
        {value as string}
      </span>
    ),
  },
  { key: "region", label: "Region", sortable: true, showFilter: true },
];

const EDITABLE_KEYS = new Set(["domain", "owner", "seats", "mrr", "renewal"]);

type AuditTrailSectionProps = {
  data: Account[];
  columns: Column<Account>[];
  showRecentEdits?: boolean;
};

const AuditTrailSection = ({
  data,
  columns,
  showRecentEdits = true,
}: AuditTrailSectionProps) => {
  const auditRef = useRef<RGGridHandle>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);

  const handleAuditLog = () => {
    const logs = auditRef.current?.getAuditLogs?.() ?? [];
    const next = [...logs].reverse();
    setAuditLogs(next);
  };

  const openAuditDrawer = () => {
    const logs = auditRef.current?.getAuditLogs?.() ?? [];
    setAuditLogs([...logs].reverse());
    setAuditDrawerOpen(true);
  };

  const closeAuditDrawer = () => {
    setAuditDrawerOpen(false);
  };

  const handleClearAudit = () => {
    auditRef.current?.clearAuditLogs?.();
    setAuditLogs([]);
  };

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
          Editable + Audit Trail
        </h2>
        <p className="text-xs text-grey-300 dark:text-slate-400">
          Double-click editable cells to update. Edited cells are flagged.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-grey-300 dark:text-slate-400">
          <span>Audit logs: {auditLogs.length}</span>
          <button
            type="button"
            onClick={openAuditDrawer}
            className="text-primary-400 hover:text-primary-500 underline underline-offset-2"
          >
            Open audit drawer
          </button>
        </div>
      </div>
      <AdvancedTable<Account>
        ref={auditRef}
        data={data}
        columns={columns}
        audit={{ enabled: true, getUser: () => "ops@rggrid.com" }}
        onAuditLog={handleAuditLog}
        showRecentEdits={showRecentEdits}
        defaultPageSize={8}
        pagination
        sortable
        resizable
        rowReorderable={false}
      />

      {auditDrawerOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/30"
            onClick={closeAuditDrawer}
          />
          <aside className="absolute right-0 top-0 h-full w-full max-w-sm bg-white dark:bg-slate-900 border-l border-grey-100 dark:border-slate-800 shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-grey-100 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-dark-200 dark:text-slate-100">
                  Audit Trail
                </p>
                <p className="text-xs text-grey-300 dark:text-slate-400">
                  {auditLogs.length} changes tracked
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClearAudit}
                  className="text-xs text-grey-300 hover:text-dark-200 dark:hover:text-slate-100"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={closeAuditDrawer}
                  className="text-xs text-grey-300 hover:text-dark-200 dark:hover:text-slate-100"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {auditLogs.length === 0 ? (
                <p className="text-xs text-grey-300">
                  No audit logs yet. Edit a cell to record a change.
                </p>
              ) : (
                auditLogs.map((log, index) => (
                  <div
                    key={`${log.rowId}-${log.column}-${log.timestamp}-${index}`}
                    className="rounded-lg border border-grey-100 dark:border-slate-800 p-3 bg-white-100 dark:bg-slate-950"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-grey-300 dark:text-slate-400">
                          Row #{log.rowId} · {log.column}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                          <span className="text-grey-200 dark:text-slate-400 line-through">
                            {String(log.oldValue)}
                          </span>
                          <span className="text-grey-200 dark:text-slate-400">
                            →
                          </span>
                          <span className="text-dark-200 dark:text-slate-100 font-semibold">
                            {String(log.newValue)}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-grey-200 dark:text-slate-400 text-right whitespace-nowrap">
                        {formatTimestamp(log.timestamp)}
                      </div>
                    </div>
                    <div className="mt-2 text-xs text-grey-300 dark:text-slate-400">
                      Edited by {log.user ?? "unknown"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
};
const EDITABLE_COLUMNS: Column<Account>[] = BASE_COLUMNS.map((col) => {
  const key = String(col.key);
  return EDITABLE_KEYS.has(key) ? { ...col, editable: true } : col;
});

const PRIORITY_STYLES: Record<WorkflowRequest["priority"], string> = {
  Low: "bg-slate-50 text-slate-700 border border-slate-200",
  Medium: "bg-amber-50 text-amber-700 border border-amber-200",
  High: "bg-rose-50 text-rose-700 border border-rose-200",
};

const WORKFLOW_COLUMNS: Column<WorkflowRequest>[] = [
  { key: "id", label: "ID", sortable: true, width: 70 },
  { key: "request", label: "Request", sortable: true },
  { key: "owner", label: "Owner", sortable: true },
  {
    key: "department",
    label: "Department",
    sortable: true,
    showFilter: true,
  },
  {
    key: "budget",
    label: "Budget",
    sortable: true,
    render: (value) => formatCurrency(Number(value)),
  },
  {
    key: "priority",
    label: "Priority",
    sortable: true,
    render: (value) => (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${PRIORITY_STYLES[value as WorkflowRequest["priority"]]}`}
      >
        {value as string}
      </span>
    ),
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    showFilter: true,
  },
  {
    key: "updated",
    label: "Last Updated",
    sortable: true,
    render: (value) => formatDate(String(value)),
  },
];

const WORKFLOW_CONFIG = {
  column: "status",
  states: ["draft", "review", "approved", "rejected"],
  transitions: {
    draft: ["review"],
    review: ["approved", "rejected"],
    rejected: ["review"],
  },
};

const WATCHLIST = new Set(["fraudlabs.io", "shadowit.co"]);

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(resolve, ms);
    if (!signal) return;
    const onAbort = () => {
      clearTimeout(timeout);
      reject(new Error("aborted"));
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
  });

const RULES: Rule<Account>[] = [
  {
    column: "domain",
    condition: (value) => {
      const domain = String(value || "").trim();
      return (
        domain.length === 0 ||
        domain.includes(" ") ||
        domain.startsWith("http") ||
        !domain.includes(".")
      );
    },
    action: "error",
    message: "Invalid domain format",
  },
  {
    column: "domain",
    condition: async (value, _row, ctx) => {
      const domain = String(value || "")
        .trim()
        .toLowerCase();
      if (!domain) return false;
      try {
        await delay(160, ctx.signal);
      } catch {
        return false;
      }
      return WATCHLIST.has(domain);
    },
    action: "error",
    message: "Domain is on the watchlist",
  },
  {
    column: "status",
    condition: (value) => value === "Churned",
    action: "error",
    message: "Account has churned",
  },
  {
    column: "status",
    condition: (value) => value === "At Risk",
    action: "warn",
    message: "Account is at risk",
  },
  {
    column: "renewal",
    condition: (value) => {
      const days = daysUntil(String(value));
      return typeof days === "number" && days < 0;
    },
    action: "error",
    message: "Renewal overdue",
  },
  {
    column: "renewal",
    condition: (value) => {
      const days = daysUntil(String(value));
      return typeof days === "number" && days >= 0 && days <= 30;
    },
    action: "warn",
    message: "Renewal within 30 days",
  },
  {
    column: "plan",
    condition: (_value, row) => row.plan === "Starter" && row.seats > 50,
    action: "warn",
    message: "Starter plan above 50 seats",
  },
  {
    column: "mrr",
    condition: (_value, row) => row.mrr <= 0,
    action: "warn",
    message: "No monthly recurring revenue",
  },
  {
    column: "mrr",
    condition: (_value, row) => row.plan === "Enterprise" && row.mrr < 2000,
    action: "info",
    message: "Enterprise MRR is unusually low",
  },
];

export default function Home() {
  return (
    <main className="p-8 min-h-screen bg-white-150 dark:bg-slate-950 transition-colors duration-200">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-dark-300 dark:text-slate-100">
          RGGrid Company Accounts
        </h1>
        <p className="text-sm text-grey-300 mt-1 dark:text-slate-400">
          {SAMPLE_DATA.length} accounts · sorting, filtering, pagination &amp;
          column resizing
        </p>
      </div>

      <div className="space-y-12">
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              Basic Table
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Core grid features only.
            </p>
          </div>
          <AdvancedTable<Account>
            data={SAMPLE_DATA}
            columns={BASE_COLUMNS}
            defaultPageSize={8}
            pagination
            sortable
            resizable
            rowReorderable={false}
          />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              Row Reordering
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Drag the handle to reorder rows (sorting disabled).
            </p>
          </div>
          <AdvancedTable<Account>
            data={SAMPLE_DATA}
            columns={BASE_COLUMNS}
            defaultPageSize={8}
            pagination
            sortable={false}
            resizable
            rowReorderable
            showRowDragHandle
          />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              Rule Engine
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Async watchlist checks, renewal risk, and plan limits.
            </p>
          </div>
          <AdvancedTable<Account>
            data={SAMPLE_DATA}
            columns={BASE_COLUMNS}
            rules={RULES}
            defaultPageSize={8}
            pagination
            sortable
            resizable
            rowReorderable={false}
          />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              Workflow States
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Move requests through draft, review, approved, and rejected.
            </p>
          </div>
          <AdvancedTable<WorkflowRequest>
            data={WORKFLOW_DATA}
            columns={WORKFLOW_COLUMNS}
            workflow={WORKFLOW_CONFIG}
            defaultPageSize={6}
            pagination
            sortable
            resizable
            rowReorderable={false}
            onStateChange={(row, nextState) => {
              console.log("Workflow updated:", row.id, nextState);
            }}
          />
        </section>

        <AuditTrailSection
          data={SAMPLE_DATA}
          columns={EDITABLE_COLUMNS}
          showRecentEdits={false}
        />
      </div>
    </main>
  );
}
