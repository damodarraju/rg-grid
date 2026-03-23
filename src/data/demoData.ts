export type DemoAccount = {
  id: number;
  company: string;
  region: string;
  country: string;
  industry: string;
  owner: string;
  mrr: number;
  arr: number;
  seats: number;
  plan: "starter" | "growth" | "enterprise";
  status: "active" | "churned" | "trial" | "paused";
  health: "good" | "at-risk" | "critical";
  nps: number;
  joinedYear: number;
};

const COMPANIES = [
  "Northwind",
  "Nimbus",
  "Stratos",
  "Cirrus",
  "Vortex",
  "Apex",
  "Zenith",
  "Meridian",
  "Orion",
  "Atlas",
  "Pinnacle",
  "Summit",
  "Horizon",
  "Luminary",
  "Cascade",
  "Solaris",
  "Nova",
  "Stellar",
  "Quantum",
  "Fusion",
  "Vector",
  "Cipher",
  "Nexus",
  "Vertex",
  "Axiom",
  "Prism",
  "Helix",
  "Synapse",
  "Relay",
  "Torque",
  "Kinetic",
  "Momentum",
  "Conduit",
  "Lattice",
  "Mosaic",
  "Cobalt",
  "Ember",
  "Flare",
  "Pulse",
  "Signal",
  "Beacon",
  "Anchor",
  "Bridge",
  "Forge",
  "Haven",
  "Vault",
  "Ledger",
  "Compass",
  "Rudder",
  "Charter",
];

const SUFFIXES = [
  "Inc",
  "LLC",
  "Corp",
  "Systems",
  "Technologies",
  "Solutions",
  "Group",
  "Labs",
  "Works",
  "Partners",
  "Ventures",
  "Global",
  "Digital",
  "Analytics",
];

const REGIONS: DemoAccount["region"][] = ["APAC", "EMEA", "Americas", "LATAM"];

const COUNTRIES_BY_REGION: Record<string, string[]> = {
  APAC: [
    "India",
    "Japan",
    "Singapore",
    "Australia",
    "South Korea",
    "China",
    "Indonesia",
  ],
  EMEA: [
    "Germany",
    "France",
    "UK",
    "Netherlands",
    "Sweden",
    "Spain",
    "Italy",
    "UAE",
  ],
  Americas: ["USA", "Canada", "Mexico"],
  LATAM: ["Brazil", "Argentina", "Colombia", "Chile", "Peru"],
};

const INDUSTRIES = [
  "SaaS",
  "Fintech",
  "Healthcare",
  "E-commerce",
  "Logistics",
  "EdTech",
  "HR Tech",
  "MarTech",
  "LegalTech",
  "PropTech",
  "InsurTech",
  "CleanTech",
];

const OWNERS = [
  "Ava Chen",
  "Noah Patel",
  "Priya Singh",
  "Leo Kim",
  "Sofia Rossi",
  "Ethan Park",
  "Mia Johnson",
  "Lucas Muller",
  "Aria Sharma",
  "Finn O'Brien",
  "Zara Ahmed",
  "Kai Tanaka",
  "Ruby Walsh",
  "Max Dubois",
  "Isla Martin",
];

const PLANS: DemoAccount["plan"][] = ["starter", "growth", "enterprise"];
const STATUSES: DemoAccount["status"][] = ["active", "churned", "trial", "paused"];

function makeRng(seed: number) {
  let s = seed >>> 0 || 1;
  return function rand(): number {
    s ^= s << 13;
    s ^= s >> 17;
    s ^= s << 5;
    return (s >>> 0) / 0x100000000;
  };
}

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)];
}

function randInt(min: number, max: number, rand: () => number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

export function generateDemoData(count = 1000): DemoAccount[] {
  const rand = makeRng(42);
  const rows: DemoAccount[] = [];
  const usedCompanies = new Set<string>();

  for (let i = 0; i < count; i += 1) {
    let company = "";
    let attempts = 0;
    do {
      company = `${pick(COMPANIES, rand)} ${pick(SUFFIXES, rand)}`;
      attempts += 1;
    } while (usedCompanies.has(company) && attempts < 20);
    usedCompanies.add(company);

    const region = pick(REGIONS, rand);
    const country = pick(COUNTRIES_BY_REGION[region], rand);
    const plan = pick(PLANS, rand);
    const status = pick(STATUSES, rand);

    const mrrRange: Record<DemoAccount["plan"], [number, number]> = {
      starter: [99, 999],
      growth: [1000, 9999],
      enterprise: [10000, 99999],
    };
    const [mrrMin, mrrMax] = mrrRange[plan];
    const mrr = randInt(mrrMin, mrrMax, rand);

    let health: DemoAccount["health"];
    if (status === "churned") {
      health = rand() < 0.7 ? "critical" : "at-risk";
    } else if (status === "trial") {
      health = rand() < 0.6 ? "good" : "at-risk";
    } else {
      const h = rand();
      health = h < 0.6 ? "good" : h < 0.85 ? "at-risk" : "critical";
    }

    const nps =
      health === "good"
        ? randInt(30, 100, rand)
        : health === "at-risk"
          ? randInt(-20, 40, rand)
          : randInt(-100, 10, rand);

    rows.push({
      id: i + 1,
      company,
      region,
      country,
      industry: pick(INDUSTRIES, rand),
      owner: pick(OWNERS, rand),
      mrr,
      arr: mrr * 12,
      seats: randInt(
        1,
        plan === "enterprise" ? 500 : plan === "growth" ? 100 : 20,
        rand,
      ),
      plan,
      status,
      health,
      nps,
      joinedYear: randInt(2018, 2025, rand),
    });
  }

  return rows;
}

export const DEMO_DATA = generateDemoData(1000);
