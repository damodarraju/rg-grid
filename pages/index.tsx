import { useCallback, useEffect, useRef, useState } from "react";
import AdvancedTable, {
  Column,
  type RGGridHandle,
} from "@/components/advancedTable";
import type { Rule } from "@/hooks/useGridRules";
import type { AuditLog } from "@/hooks/useAuditTrail";
import type {
  ChartData,
  ChartsPluginApi,
} from "@/features/charts/useChartsFeaturePlugin";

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

type OrgMember = {
  id: number;
  managerId?: number;
  name: string;
  avatar?: string;
  title: string;
  department:
    | "Executive"
    | "Engineering"
    | "Product"
    | "Finance"
    | "Operations";
  location: "San Francisco" | "New York" | "London" | "Remote";
  level: "L3" | "L4" | "L5" | "L6" | "L7";
  budget: number;
  status: "draft" | "review" | "approved" | "rejected";
};

type MediaNode = {
  id: string;
  title: string;
  cover?: string;
  artist: string;
  kind: "Album" | "Track";
  genre: string;
  duration: string;
  streams: number;
  tracks?: MediaNode[];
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

const ORG_DATA: OrgMember[] = [
  {
    id: 1,
    name: "Aria Sloan",
    title: "CEO",
    department: "Executive",
    location: "San Francisco",
    level: "L7",
    budget: 2500000,
    status: "approved",
  },
  {
    id: 2,
    managerId: 1,
    name: "Noah Patel",
    title: "CTO",
    department: "Engineering",
    location: "San Francisco",
    level: "L7",
    budget: 1800000,
    status: "review",
  },
  {
    id: 3,
    managerId: 1,
    name: "Maya Ortiz",
    title: "CFO",
    department: "Finance",
    location: "New York",
    level: "L7",
    budget: 950000,
    status: "approved",
  },
  {
    id: 4,
    managerId: 1,
    name: "Liam Chen",
    title: "COO",
    department: "Operations",
    location: "London",
    level: "L7",
    budget: 780000,
    status: "review",
  },
  {
    id: 5,
    managerId: 2,
    name: "Olivia Kim",
    title: "Director of Platform",
    department: "Engineering",
    location: "Remote",
    level: "L6",
    budget: 420000,
    status: "review",
  },
  {
    id: 6,
    managerId: 2,
    name: "Ethan Brooks",
    title: "Director of Product",
    department: "Product",
    location: "New York",
    level: "L6",
    budget: 360000,
    status: "draft",
  },
  {
    id: 7,
    managerId: 5,
    name: "Ava Rivera",
    title: "Staff Engineer",
    department: "Engineering",
    location: "Remote",
    level: "L5",
    budget: 210000,
    status: "approved",
  },
  {
    id: 8,
    managerId: 5,
    name: "Jonas Weber",
    title: "Senior Engineer",
    department: "Engineering",
    location: "London",
    level: "L4",
    budget: 165000,
    status: "review",
  },
  {
    id: 9,
    managerId: 6,
    name: "Priya Nair",
    title: "Product Manager",
    department: "Product",
    location: "San Francisco",
    level: "L5",
    budget: 185000,
    status: "draft",
  },
  {
    id: 10,
    managerId: 4,
    name: "Lucas Grant",
    title: "Ops Program Lead",
    department: "Operations",
    location: "Remote",
    level: "L4",
    budget: 145000,
    status: "rejected",
  },
  {
    id: 11,
    managerId: 3,
    name: "Sienna Moore",
    title: "Director of Finance Systems",
    department: "Finance",
    location: "New York",
    level: "L6",
    budget: 340000,
    status: "review",
  },
  {
    id: 12,
    managerId: 11,
    name: "Victor Ramos",
    title: "FP&A Manager",
    department: "Finance",
    location: "London",
    level: "L5",
    budget: 205000,
    status: "approved",
  },
  {
    id: 13,
    managerId: 12,
    name: "Elena Rossi",
    title: "Senior Financial Analyst",
    department: "Finance",
    location: "Remote",
    level: "L4",
    budget: 135000,
    status: "review",
  },
  {
    id: 14,
    managerId: 4,
    name: "Haruto Sato",
    title: "Director of Global Ops",
    department: "Operations",
    location: "London",
    level: "L6",
    budget: 330000,
    status: "review",
  },
  {
    id: 15,
    managerId: 14,
    name: "Alina Gupta",
    title: "Supply Chain Lead",
    department: "Operations",
    location: "New York",
    level: "L5",
    budget: 198000,
    status: "draft",
  },
  {
    id: 16,
    managerId: 2,
    name: "Mia Novak",
    title: "Director of Security Engineering",
    department: "Engineering",
    location: "San Francisco",
    level: "L6",
    budget: 410000,
    status: "approved",
  },
  {
    id: 17,
    managerId: 16,
    name: "Zoe Ramirez",
    title: "Staff Security Engineer",
    department: "Engineering",
    location: "Remote",
    level: "L5",
    budget: 225000,
    status: "review",
  },
  {
    id: 18,
    managerId: 6,
    name: "Nora Bennett",
    title: "Principal Product Designer",
    department: "Product",
    location: "San Francisco",
    level: "L5",
    budget: 215000,
    status: "approved",
  },
  {
    id: 19,
    managerId: 6,
    name: "James Reed",
    title: "Growth Product Manager",
    department: "Product",
    location: "Remote",
    level: "L4",
    budget: 178000,
    status: "review",
  },
  {
    id: 20,
    managerId: 5,
    name: "Leo Park",
    title: "Platform Engineer",
    department: "Engineering",
    location: "London",
    level: "L4",
    budget: 158000,
    status: "draft",
  },
  {
    id: 21,
    managerId: 5,
    name: "Isla Grant",
    title: "Site Reliability Engineer",
    department: "Engineering",
    location: "New York",
    level: "L3",
    budget: 132000,
    status: "approved",
  },
  {
    id: 22,
    managerId: 14,
    name: "Jonas Cole",
    title: "Regional Operations Manager",
    department: "Operations",
    location: "Remote",
    level: "L4",
    budget: 166000,
    status: "review",
  },
];

const MEDIA_DATA: MediaNode[] = [
  {
    id: "album-aurora",
    title: "Aurora Signals",
    cover: "https://picsum.photos/seed/aurora-signals/140/140",
    artist: "Northwind Ensemble",
    kind: "Album",
    genre: "Electronic",
    duration: "-",
    streams: 42000000,
    tracks: [
      {
        id: "track-aurora-01",
        title: "Daybreak",
        artist: "Northwind Ensemble",
        kind: "Track",
        genre: "Electronic",
        duration: "3:49",
        streams: 8800000,
      },
      {
        id: "track-aurora-02",
        title: "Static Bloom",
        artist: "Northwind Ensemble",
        kind: "Track",
        genre: "Electronic",
        duration: "4:11",
        streams: 6100000,
      },
    ],
  },
  {
    id: "album-midnight",
    title: "Midnight Courier",
    cover: "https://picsum.photos/seed/midnight-courier/140/140",
    artist: "Violet Transit",
    kind: "Album",
    genre: "Synthwave",
    duration: "-",
    streams: 31500000,
    tracks: [
      {
        id: "track-midnight-01",
        title: "Neon Route",
        artist: "Violet Transit",
        kind: "Track",
        genre: "Synthwave",
        duration: "4:02",
        streams: 5400000,
      },
    ],
  },
  {
    id: "album-harbor",
    title: "Harbor Sessions",
    cover: "https://picsum.photos/seed/harbor-sessions/140/140",
    artist: "Glass Lantern",
    kind: "Album",
    genre: "Indie",
    duration: "-",
    streams: 22800000,
    tracks: [
      {
        id: "track-harbor-01",
        title: "Tidal Roads",
        artist: "Glass Lantern",
        kind: "Track",
        genre: "Indie",
        duration: "3:57",
        streams: 3900000,
      },
      {
        id: "track-harbor-02",
        title: "Harborline",
        artist: "Glass Lantern",
        kind: "Track",
        genre: "Indie",
        duration: "4:09",
        streams: 3050000,
      },
    ],
  },
  {
    id: "album-solar",
    title: "Solar Drift",
    cover: "https://picsum.photos/seed/solar-drift/140/140",
    artist: "Atlas District",
    kind: "Album",
    genre: "Alt Pop",
    duration: "-",
    streams: 27400000,
    tracks: [
      {
        id: "track-solar-01",
        title: "Polar Morning",
        artist: "Atlas District",
        kind: "Track",
        genre: "Alt Pop",
        duration: "3:36",
        streams: 3600000,
      },
      {
        id: "track-solar-02",
        title: "Heat Map",
        artist: "Atlas District",
        kind: "Track",
        genre: "Alt Pop",
        duration: "3:58",
        streams: 3310000,
      },
    ],
  },
  {
    id: "album-cobalt",
    title: "Cobalt Nights",
    cover: "https://picsum.photos/seed/cobalt-nights/140/140",
    artist: "Cedar Static",
    kind: "Album",
    genre: "Rock",
    duration: "-",
    streams: 19800000,
    tracks: [
      {
        id: "track-cobalt-01",
        title: "Afterburn",
        artist: "Cedar Static",
        kind: "Track",
        genre: "Rock",
        duration: "4:12",
        streams: 2480000,
      },
      {
        id: "track-cobalt-02",
        title: "Late Checkout",
        artist: "Cedar Static",
        kind: "Track",
        genre: "Rock",
        duration: "4:41",
        streams: 2820000,
      },
    ],
  },
  {
    id: "album-echo",
    title: "Echo District",
    cover: "https://picsum.photos/seed/echo-district/140/140",
    artist: "Nimbus Avenue",
    kind: "Album",
    genre: "R&B",
    duration: "-",
    streams: 33200000,
    tracks: [
      {
        id: "track-echo-01",
        title: "Threadline",
        artist: "Nimbus Avenue",
        kind: "Track",
        genre: "R&B",
        duration: "3:47",
        streams: 4200000,
      },
      {
        id: "track-echo-02",
        title: "Dimmer",
        artist: "Nimbus Avenue",
        kind: "Track",
        genre: "R&B",
        duration: "4:18",
        streams: 3780000,
      },
    ],
  },
];

const MEDIA_LAZY_TRACKS: Record<string, MediaNode[]> = {
  "album-aurora": [
    {
      id: "track-aurora-03",
      title: "Vector Rain",
      artist: "Northwind Ensemble",
      kind: "Track",
      genre: "Electronic",
      duration: "4:07",
      streams: 2950000,
    },
  ],
  "album-midnight": [
    {
      id: "track-midnight-02",
      title: "Signal Fade",
      artist: "Violet Transit",
      kind: "Track",
      genre: "Synthwave",
      duration: "4:28",
      streams: 3200000,
    },
    {
      id: "track-midnight-03",
      title: "Inbound",
      artist: "Violet Transit",
      kind: "Track",
      genre: "Synthwave",
      duration: "3:41",
      streams: 2750000,
    },
  ],
  "album-harbor": [
    {
      id: "track-harbor-03",
      title: "Rope & Anchor",
      artist: "Glass Lantern",
      kind: "Track",
      genre: "Indie",
      duration: "3:33",
      streams: 2410000,
    },
  ],
  "album-solar": [
    {
      id: "track-solar-03",
      title: "Sunroom",
      artist: "Atlas District",
      kind: "Track",
      genre: "Alt Pop",
      duration: "3:21",
      streams: 2640000,
    },
  ],
  "album-cobalt": [
    {
      id: "track-cobalt-03",
      title: "Redline Letters",
      artist: "Cedar Static",
      kind: "Track",
      genre: "Rock",
      duration: "5:02",
      streams: 2210000,
    },
  ],
  "album-echo": [
    {
      id: "track-echo-03",
      title: "Soft Return",
      artist: "Nimbus Avenue",
      kind: "Track",
      genre: "R&B",
      duration: "4:05",
      streams: 2860000,
    },
  ],
};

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

const getInitials = (value: string) =>
  value
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const hashSeed = (value: string) => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
};

const ORG_INITIAL_THEMES = [
  "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/35 dark:text-sky-100 dark:border-sky-800",
  "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/35 dark:text-emerald-100 dark:border-emerald-800",
  "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-900/35 dark:text-violet-100 dark:border-violet-800",
  "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/35 dark:text-amber-100 dark:border-amber-800",
  "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/35 dark:text-rose-100 dark:border-rose-800",
  "bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-900/35 dark:text-cyan-100 dark:border-cyan-800",
];

const MEDIA_COVER_GRADIENTS = [
  "from-fuchsia-600 via-violet-600 to-indigo-700",
  "from-cyan-500 via-blue-600 to-indigo-700",
  "from-emerald-500 via-teal-600 to-cyan-700",
  "from-amber-500 via-orange-600 to-rose-700",
  "from-pink-500 via-rose-600 to-red-700",
  "from-slate-500 via-slate-700 to-slate-900",
];

const themeBySeed = (themes: string[], seed: string) =>
  themes[hashSeed(seed) % themes.length];

const orgInitialTheme = (name: string) => themeBySeed(ORG_INITIAL_THEMES, name);
const mediaCoverTheme = (id: string) => themeBySeed(MEDIA_COVER_GRADIENTS, id);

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

const CHART_PREVIEW_COLORS = [
  "#00797D",
  "#016366",
  "#001F2A",
  "#1A5998",
  "#1C6B50",
  "#8C601A",
  "#8C2E2E",
  "#575757",
];

const formatCompactValue = (value: number): string => {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
};

const createChartSignature = (data: ChartData | null): string => {
  if (!data) return "null";
  const pointsSignature = data.points
    .map((point) => `${point.key}:${point.value.toFixed(4)}`)
    .join("|");
  return `${data.type}:${data.xKey}:${data.yKey ?? ""}:${data.aggregate}:${data.totalRows}:${pointsSignature}`;
};

const useChartPreview = (tableId: string, enabled: boolean) => {
  const tableRef = useRef<RGGridHandle>(null);
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const signatureRef = useRef<string>("null");

  const refreshChart = useCallback(() => {
    const pluginApi = tableRef.current?.getPlugin?.("charts");
    if (!pluginApi || typeof pluginApi !== "object") return;

    const chartsApi = pluginApi as Partial<ChartsPluginApi>;
    if (typeof chartsApi.generateDefaultChartData !== "function") return;

    const nextChartData = chartsApi.generateDefaultChartData();
    const nextSignature = createChartSignature(nextChartData);
    if (nextSignature === signatureRef.current) return;

    signatureRef.current = nextSignature;
    setChartData(nextChartData);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    refreshChart();
    const intervalId = window.setInterval(refreshChart, 700);
    return () => window.clearInterval(intervalId);
  }, [enabled, refreshChart]);

  return {
    tableId,
    tableRef,
    chartData,
    refreshChart,
  };
};

type ChartPreviewPanelProps = {
  tableId: string;
  theme: "light" | "dark";
  title: string;
  subtitle: string;
  data: ChartData | null;
  onRefresh: () => void;
};

const ChartPreviewPanel = ({
  tableId,
  theme,
  title,
  subtitle,
  data,
  onRefresh,
}: ChartPreviewPanelProps) => {
  const points = data?.points ?? [];
  const maxValue = Math.max(...points.map((point) => point.value), 0);
  const chartType = data?.type ?? "bar";

  const pieTotal = points.reduce((sum, point) => sum + point.value, 0);
  let consumed = 0;
  const pieGradient =
    pieTotal > 0
      ? `conic-gradient(${points
          .map((point, index) => {
            const start = (consumed / pieTotal) * 360;
            consumed += point.value;
            const end = (consumed / pieTotal) * 360;
            return `${CHART_PREVIEW_COLORS[index % CHART_PREVIEW_COLORS.length]} ${start}deg ${end}deg`;
          })
          .join(", ")})`
      : "conic-gradient(#e2e8f0 0deg 360deg)";

  const lineWidth = 480;
  const lineHeight = 140;
  const linePadding = 16;
  const lineValues = points.map((point) => point.value);
  const lineMin = lineValues.length > 0 ? Math.min(...lineValues) : 0;
  const lineMax = lineValues.length > 0 ? Math.max(...lineValues) : 0;
  const lineRange = lineMax - lineMin || 1;
  const lineX = (index: number) => {
    if (points.length <= 1) return lineWidth / 2;
    return (
      linePadding +
      (index / (points.length - 1)) * (lineWidth - linePadding * 2)
    );
  };
  const lineY = (value: number) => {
    return (
      lineHeight -
      linePadding -
      ((value - lineMin) / lineRange) * (lineHeight - linePadding * 2)
    );
  };
  const polylinePoints = points
    .map((point, index) => `${lineX(index)},${lineY(point.value)}`)
    .join(" ");
  const isDark = theme === "dark";

  return (
    <div
      id={`${tableId}-chart-preview`}
      data-chart-table-id={tableId}
      className={`overflow-hidden rounded-lg border px-3 py-2.5 space-y-2 ${
        isDark
          ? "border-slate-700 bg-slate-900"
          : "border-grey-100 bg-white-100"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            className={`text-xs font-semibold ${
              isDark ? "text-slate-100" : "text-dark-300"
            }`}
          >
            {title}
          </h3>
          <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-grey-300"}`}>
            {subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className={`text-[11px] leading-none px-2 py-1 rounded-md border ${
            isDark
              ? "border-slate-700 bg-slate-800 text-slate-300 hover:text-slate-100"
              : "border-grey-100 bg-white-150 text-grey-300 hover:text-dark-200"
          }`}
        >
          Refresh
        </button>
      </div>

      {data && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="inline-flex items-center rounded px-1.5 py-0.5 bg-primary-100 text-primary-500">
            {data.type.toUpperCase()}
          </span>
          <span
            className={`inline-flex items-center rounded px-1.5 py-0.5 ${
              isDark
                ? "bg-slate-800 text-slate-300"
                : "bg-white-200 text-grey-300"
            }`}
          >
            {data.aggregate.toUpperCase()}
          </span>
          <span
            className={`inline-flex items-center rounded px-1.5 py-0.5 ${
              isDark
                ? "bg-slate-800 text-slate-300"
                : "bg-white-200 text-grey-300"
            }`}
          >
            {data.totalRows} rows
          </span>
        </div>
      )}

      {!data ? (
        <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-grey-300"}`}>
          Chart plugin not available yet.
        </p>
      ) : points.length === 0 ? (
        <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-grey-300"}`}>
          No rows in current processed dataset.
        </p>
      ) : chartType === "pie" ? (
        <div className="grid gap-2 md:grid-cols-[108px_1fr] items-center">
          <div className="flex items-center justify-center">
            <div
              className={`h-24 w-24 rounded-full border ${
                isDark ? "border-slate-700" : "border-grey-100"
              }`}
              style={{ background: pieGradient }}
              aria-label={`pie-chart-preview-${tableId}`}
            />
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
            {points.map((point, index) => (
              <div
                key={`${tableId}-pie-${point.key}`}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-1.5 text-[11px]"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      CHART_PREVIEW_COLORS[index % CHART_PREVIEW_COLORS.length],
                  }}
                />
                <span
                  className={`truncate ${
                    isDark ? "text-slate-100" : "text-dark-300"
                  }`}
                >
                  {point.label}
                </span>
                <span className={`${isDark ? "text-slate-400" : "text-grey-300"}`}>
                  {formatCompactValue(point.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : chartType === "line" ? (
        <div className="space-y-2">
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${lineWidth} ${lineHeight}`}
              className="w-full min-w-[260px] h-28"
              role="img"
              aria-label="line-chart-preview"
            >
              <rect
                x={0}
                y={0}
                width={lineWidth}
                height={lineHeight}
                fill="transparent"
              />
              <polyline
                points={polylinePoints}
                fill="none"
                stroke={CHART_PREVIEW_COLORS[0]}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((point, index) => (
                <circle
                  key={`${tableId}-line-dot-${point.key}`}
                  cx={lineX(index)}
                  cy={lineY(point.value)}
                  r={3.5}
                  fill={CHART_PREVIEW_COLORS[index % CHART_PREVIEW_COLORS.length]}
                />
              ))}
            </svg>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
            {points.map((point) => (
              <div
                key={`${tableId}-line-card-${point.key}`}
                className={`rounded px-1.5 py-1 border ${
                  isDark
                    ? "bg-slate-950 border-slate-800"
                    : "bg-white-150 border-grey-100"
                }`}
              >
                <p
                  className={`text-[10px] truncate ${
                    isDark ? "text-slate-400" : "text-grey-300"
                  }`}
                >
                  {point.label}
                </p>
                <p
                  className={`text-[11px] font-medium ${
                    isDark ? "text-slate-100" : "text-dark-300"
                  }`}
                >
                  {formatCompactValue(point.value)}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
          {points.map((point, index) => {
            const widthPercent =
              maxValue > 0 ? Math.max((point.value / maxValue) * 100, 4) : 0;

            return (
              <div
                key={`${tableId}-bar-${point.key}`}
                className="grid grid-cols-[92px_1fr_auto] items-center gap-2"
              >
                <span
                  className={`text-[11px] truncate ${
                    isDark ? "text-slate-100" : "text-dark-300"
                  }`}
                >
                  {point.label}
                </span>
                <div
                  className={`h-2 rounded-full overflow-hidden ${
                    isDark ? "bg-slate-800" : "bg-grey-100"
                  }`}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${widthPercent}%`,
                      backgroundColor:
                        CHART_PREVIEW_COLORS[index % CHART_PREVIEW_COLORS.length],
                    }}
                  />
                </div>
                <span className={`text-[11px] ${isDark ? "text-slate-400" : "text-grey-300"}`}>
                  {formatCompactValue(point.value)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {data && (
        <p className={`text-[10px] ${isDark ? "text-slate-400" : "text-grey-300"}`}>
          {data.type.toUpperCase()} • {data.aggregate.toUpperCase()} • {data.totalRows}{" "}
          processed rows
        </p>
      )}
    </div>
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

const ORG_LEVEL_STYLES: Record<OrgMember["level"], string> = {
  L3: "bg-slate-50 text-slate-700 border border-slate-200",
  L4: "bg-blue-50 text-blue-700 border border-blue-200",
  L5: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  L6: "bg-purple-50 text-purple-700 border border-purple-200",
  L7: "bg-rose-50 text-rose-700 border border-rose-200",
};

const MEDIA_KIND_STYLES: Record<MediaNode["kind"], string> = {
  Album: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  Track: "bg-sky-50 text-sky-700 border border-sky-200",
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

const ORG_WORKFLOW_CONFIG = {
  column: "status",
  states: ["draft", "review", "approved", "rejected"],
  transitions: {
    draft: ["review"],
    review: ["approved", "rejected"],
    rejected: ["review"],
  },
};

const ORG_COLUMNS: Column<OrgMember>[] = [
  {
    key: "name",
    label: "Name",
    sortable: true,
    render: (_value, row) => (
      <div className="flex items-center gap-2 min-w-0">
        {row.avatar ? (
          <img
            src={row.avatar}
            alt={`${row.name} avatar`}
            loading="lazy"
            className="h-7 w-7 rounded-full border border-grey-100 dark:border-slate-700 object-cover flex-shrink-0"
          />
        ) : (
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-semibold tracking-wide flex-shrink-0 ${orgInitialTheme(row.name)}`}
          >
            {getInitials(row.name)}
          </span>
        )}
        <span className="truncate">{row.name}</span>
      </div>
    ),
  },
  { key: "id", label: "ID", sortable: true, width: 70 },
  { key: "title", label: "Title", sortable: true },
  { key: "department", label: "Department", sortable: true, showFilter: true },
  {
    key: "location",
    label: "Location",
    sortable: true,
    showFilter: true,
    editable: true,
  },
  {
    key: "level",
    label: "Level",
    sortable: true,
    render: (value) => (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ORG_LEVEL_STYLES[value as OrgMember["level"]]}`}
      >
        {value as string}
      </span>
    ),
  },
  {
    key: "budget",
    label: "Budget",
    sortable: true,
    editable: true,
    render: (value) => formatCurrency(Number(value)),
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    showFilter: true,
  },
];

const ORG_RULES: Rule<OrgMember>[] = [
  {
    column: "budget",
    condition: (_value, row) =>
      row.department === "Engineering" &&
      (row.level === "L6" || row.level === "L7") &&
      row.budget < 500000,
    action: "warn",
    message: "Leadership budget is below engineering baseline",
  },
  {
    column: "location",
    condition: (_value, row) => row.level === "L7" && row.location === "Remote",
    action: "info",
    message: "Executive role is fully remote",
  },
  {
    column: "status",
    condition: (value) => value === "rejected",
    action: "error",
    message: "Plan rejected; requires rework",
  },
];

const MEDIA_COLUMNS: Column<MediaNode>[] = [
  {
    key: "title",
    label: "Title",
    sortable: true,
    render: (_value, row) => (
      <div className="flex items-center gap-2 min-w-0">
        {row.cover ? (
          <img
            src={row.cover}
            alt={`${row.title} cover`}
            loading="lazy"
            className="h-10 w-10 rounded-md border border-grey-100 dark:border-slate-700 object-cover flex-shrink-0"
          />
        ) : (
          <div
            className={`relative h-10 w-10 overflow-hidden rounded-md border border-grey-100 dark:border-slate-700 bg-gradient-to-br ${mediaCoverTheme(row.id)} flex-shrink-0`}
            aria-hidden
          >
            <div className="absolute inset-0 bg-black/15" />
            <div className="absolute left-1 right-1 bottom-1">
              <div className="truncate text-[8px] font-semibold leading-none tracking-wide text-white/90">
                {row.kind === "Album" ? "ALBUM" : "TRACK"}
              </div>
            </div>
          </div>
        )}
        <span className="truncate">{row.title}</span>
      </div>
    ),
  },
  { key: "artist", label: "Artist", sortable: true },
  {
    key: "kind",
    label: "Type",
    sortable: true,
    showFilter: true,
    render: (value) => (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${MEDIA_KIND_STYLES[value as MediaNode["kind"]]}`}
      >
        {value as string}
      </span>
    ),
  },
  { key: "genre", label: "Genre", sortable: true, showFilter: true },
  { key: "duration", label: "Duration", sortable: true },
  {
    key: "streams",
    label: "Streams",
    sortable: true,
    render: (value) => Number(value).toLocaleString("en-US"),
  },
];

const MEDIA_RULES: Rule<MediaNode>[] = [
  {
    column: "streams",
    condition: (_value, row) => row.kind === "Track" && row.streams < 3000000,
    action: "warn",
    message: "Track is under 3M streams",
  },
];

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

const loadMediaChildren = async (row: MediaNode): Promise<MediaNode[]> => {
  if (row.kind !== "Album") return [];
  await delay(180);
  return MEDIA_LAZY_TRACKS[row.id] ? [...MEDIA_LAZY_TRACKS[row.id]] : [];
};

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
  const [accordionMode, setAccordionMode] = useState<"single" | "multiple">(
    "multiple",
  );
  const [showAccountsChartPanel, setShowAccountsChartPanel] = useState(true);
  const [showOrgChartPanel, setShowOrgChartPanel] = useState(true);
  const [showPlanChartPanel, setShowPlanChartPanel] = useState(true);
  const [accountsChartTheme, setAccountsChartTheme] = useState<"light" | "dark">(
    "light",
  );
  const [orgChartTheme, setOrgChartTheme] = useState<"light" | "dark">("light");
  const [planChartTheme, setPlanChartTheme] = useState<"light" | "dark">("light");
  const {
    tableId: accountsChartTableId,
    tableRef: accountsChartTableRef,
    chartData: accountsChartData,
    refreshChart: refreshAccountsChart,
  } = useChartPreview("accounts-all-features", showAccountsChartPanel);
  const {
    tableId: orgChartTableId,
    tableRef: orgChartTableRef,
    chartData: orgChartData,
    refreshChart: refreshOrgChart,
  } = useChartPreview("org-all-features", showOrgChartPanel);
  const {
    tableId: planChartTableId,
    tableRef: planChartTableRef,
    chartData: planChartData,
    refreshChart: refreshPlanChart,
  } = useChartPreview("plan-all-features", showPlanChartPanel);

  useEffect(() => {
    if (!showOrgChartPanel) return;
    refreshOrgChart();
  }, [accordionMode, refreshOrgChart, showOrgChartPanel]);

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

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              Employee Hierarchy (Tree + Rules + Workflow + Audit)
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Flat parent-child model with accordion rows and full plugin stack.
            </p>
          </div>
          <AdvancedTable<OrgMember>
            key={`accordion-mode-${accordionMode}`}
            data={ORG_DATA}
            columns={ORG_COLUMNS}
            getRowId={(row) => row.id}
            tree={{
              getId: (row) => row.id,
              getParentId: (row) => row.managerId,
              defaultExpanded: true,
              indentSize: 18,
            }}
            rules={ORG_RULES}
            workflow={ORG_WORKFLOW_CONFIG}
            audit={{ enabled: true, getUser: () => "org-admin@rggrid.com" }}
            editable
            showRecentEdits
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
              Album → Tracks (Nested Tree + Lazy Children)
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Nested children model with deterministic expansion, filtering, and
              sorting.
            </p>
          </div>
          <AdvancedTable<MediaNode>
            data={MEDIA_DATA}
            columns={MEDIA_COLUMNS}
            getRowId={(row) => row.id}
            tree={{
              childrenKey: "tracks",
              getId: (row) => row.id,
              defaultExpanded: false,
              indentSize: 18,
              lazyLoadChildren: loadMediaChildren,
            }}
            rules={MEDIA_RULES}
            defaultPageSize={8}
            pagination
            sortable
            resizable
            rowReorderable={false}
          />
        </section>

        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
                Accordion Mode Selector (Single vs Multiple Open)
              </h2>
              <p className="text-xs text-grey-300 dark:text-slate-400">
                Switch between one-open-at-a-time accordion and multi-open tree
                behavior.
              </p>
            </div>
            <div className="inline-flex items-center rounded-lg border border-grey-100 dark:border-slate-700 p-1 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setAccordionMode("single")}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                  accordionMode === "single"
                    ? "bg-dark-200 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "text-grey-300 hover:text-dark-200 dark:text-slate-300 dark:hover:text-slate-100"
                }`}
              >
                Single Open
              </button>
              <button
                type="button"
                onClick={() => setAccordionMode("multiple")}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                  accordionMode === "multiple"
                    ? "bg-dark-200 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "text-grey-300 hover:text-dark-200 dark:text-slate-300 dark:hover:text-slate-100"
                }`}
              >
                Multiple Open
              </button>
            </div>
          </div>
          <AdvancedTable<OrgMember>
            data={ORG_DATA}
            columns={ORG_COLUMNS}
            getRowId={(row) => row.id}
            tree={{
              getId: (row) => row.id,
              getParentId: (row) => row.managerId,
              defaultExpanded: false,
              indentSize: 18,
              expansionMode: accordionMode,
            }}
            defaultPageSize={10}
            pagination
            sortable
            resizable
            rowReorderable={false}
          />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              All New Features: Accounts + Rules + Audit + Charts (Bar)
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Full account stack with editable cells, rules, audit history, and
              chart-ready grouped sums by region.
            </p>
          </div>
          <AdvancedTable<Account>
            ref={accountsChartTableRef}
            onThemeChange={setAccountsChartTheme}
            data={SAMPLE_DATA}
            columns={EDITABLE_COLUMNS}
            rules={RULES}
            audit={{ enabled: true, getUser: () => "growth-ops@rggrid.com" }}
            editable
            showRecentEdits
            searchRightSideElement={
              <button
                type="button"
                onClick={() => setShowAccountsChartPanel((previous) => !previous)}
                className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
                  showAccountsChartPanel
                    ? "border-primary-300 bg-primary-100 text-primary-500"
                    : "border-grey-100 dark:border-slate-700 bg-white-150 dark:bg-slate-800 text-grey-300 dark:text-slate-300"
                }`}
              >
                {showAccountsChartPanel ? "Hide Chart" : "Show Chart"}
              </button>
            }
            tableRightSideElement={
              showAccountsChartPanel ? (
                <ChartPreviewPanel
                  tableId={accountsChartTableId}
                  theme={accountsChartTheme}
                  title="Chart Preview: Region vs MRR"
                  subtitle="Grouped by region using SUM(mrr) from processed rows."
                  data={accountsChartData}
                  onRefresh={refreshAccountsChart}
                />
              ) : undefined
            }
            charts={{
              enabled: true,
              defaultChart: {
                type: "bar",
                xKey: "region",
                yKey: "mrr",
                aggregate: "sum",
              },
            }}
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
              All New Features: Org Accordion + Workflow + Charts (Line)
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Uses the selected accordion mode above with tree flattening,
              workflow transitions, rules, audit, and average budget trend data.
            </p>
          </div>
          <AdvancedTable<OrgMember>
            ref={orgChartTableRef}
            onThemeChange={setOrgChartTheme}
            key={`org-all-features-${accordionMode}`}
            data={ORG_DATA}
            columns={ORG_COLUMNS}
            getRowId={(row) => row.id}
            tree={{
              getId: (row) => row.id,
              getParentId: (row) => row.managerId,
              defaultExpanded: false,
              indentSize: 18,
              expansionMode: accordionMode,
            }}
            rules={ORG_RULES}
            workflow={ORG_WORKFLOW_CONFIG}
            audit={{ enabled: true, getUser: () => "org-admin@rggrid.com" }}
            editable
            showRecentEdits
            searchRightSideElement={
              <button
                type="button"
                onClick={() => setShowOrgChartPanel((previous) => !previous)}
                className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
                  showOrgChartPanel
                    ? "border-primary-300 bg-primary-100 text-primary-500"
                    : "border-grey-100 dark:border-slate-700 bg-white-150 dark:bg-slate-800 text-grey-300 dark:text-slate-300"
                }`}
              >
                {showOrgChartPanel ? "Hide Chart" : "Show Chart"}
              </button>
            }
            tableRightSideElement={
              showOrgChartPanel ? (
                <ChartPreviewPanel
                  tableId={orgChartTableId}
                  theme={orgChartTheme}
                  title="Chart Preview: Department Budget Trend"
                  subtitle="Grouped by department using AVG(budget) from tree-filtered rows."
                  data={orgChartData}
                  onRefresh={refreshOrgChart}
                />
              ) : undefined
            }
            charts={{
              enabled: true,
              defaultChart: {
                type: "line",
                xKey: "department",
                yKey: "budget",
                aggregate: "avg",
              },
            }}
            defaultPageSize={10}
            pagination
            sortable
            resizable
            rowReorderable={false}
          />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-dark-300 dark:text-slate-100">
              All New Features: Plan Distribution + Charts (Pie)
            </h2>
            <p className="text-xs text-grey-300 dark:text-slate-400">
              Pie chart configuration for grouped counts by plan, with
              filtering, sorting, pagination, and rule validation enabled.
            </p>
          </div>
          <AdvancedTable<Account>
            ref={planChartTableRef}
            onThemeChange={setPlanChartTheme}
            data={SAMPLE_DATA}
            columns={BASE_COLUMNS}
            rules={RULES}
            searchRightSideElement={
              <button
                type="button"
                onClick={() => setShowPlanChartPanel((previous) => !previous)}
                className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
                  showPlanChartPanel
                    ? "border-primary-300 bg-primary-100 text-primary-500"
                    : "border-grey-100 dark:border-slate-700 bg-white-150 dark:bg-slate-800 text-grey-300 dark:text-slate-300"
                }`}
              >
                {showPlanChartPanel ? "Hide Chart" : "Show Chart"}
              </button>
            }
            tableRightSideElement={
              showPlanChartPanel ? (
                <ChartPreviewPanel
                  tableId={planChartTableId}
                  theme={planChartTheme}
                  title="Chart Preview: Plan Distribution"
                  subtitle="Grouped by plan using COUNT(*) from the current processed dataset."
                  data={planChartData}
                  onRefresh={refreshPlanChart}
                />
              ) : undefined
            }
            charts={{
              enabled: true,
              defaultChart: {
                type: "pie",
                xKey: "plan",
                aggregate: "count",
              },
            }}
            defaultPageSize={8}
            pagination
            sortable
            resizable
            rowReorderable={false}
          />
        </section>
      </div>
    </main>
  );
}
