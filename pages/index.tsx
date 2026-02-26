import AdvancedTable, { Column } from "@/components/advancedTable";

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
};

const SAMPLE_DATA: User[] = [
  {
    id: 1,
    name: "Alice Johnson",
    email: "alice@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 2,
    name: "Bob Smith",
    email: "bob@example.com",
    role: "Editor",
    status: "Inactive",
  },
  {
    id: 3,
    name: "Carol White",
    email: "carol@example.com",
    role: "Viewer",
    status: "Active",
  },
  {
    id: 4,
    name: "Dave Brown",
    email: "dave@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 5,
    name: "Eve Davis",
    email: "eve@example.com",
    role: "Admin",
    status: "Inactive",
  },
  {
    id: 6,
    name: "Frank Miller",
    email: "frank@example.com",
    role: "Viewer",
    status: "Active",
  },
  {
    id: 7,
    name: "Grace Lee",
    email: "grace@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 8,
    name: "Hank Wilson",
    email: "hank@example.com",
    role: "Viewer",
    status: "Inactive",
  },
  {
    id: 9,
    name: "Ivy Moore",
    email: "ivy@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 10,
    name: "Jack Taylor",
    email: "jack@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 11,
    name: "Karen Anderson",
    email: "karen@example.com",
    role: "Viewer",
    status: "Inactive",
  },
  {
    id: 12,
    name: "Leo Thomas",
    email: "leo@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 13,
    name: "Mia Jackson",
    email: "mia@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 14,
    name: "Nate Harris",
    email: "nate@example.com",
    role: "Viewer",
    status: "Inactive",
  },
  {
    id: 15,
    name: "Olivia Martin",
    email: "olivia@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 16,
    name: "Paul Garcia",
    email: "paul@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 17,
    name: "Quinn Martinez",
    email: "quinn@example.com",
    role: "Viewer",
    status: "Inactive",
  },
  {
    id: 18,
    name: "Rachel Robinson",
    email: "rachel@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 19,
    name: "Sam Clark",
    email: "sam@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 20,
    name: "Tina Rodriguez",
    email: "tina@example.com",
    role: "Viewer",
    status: "Inactive",
  },
  {
    id: 21,
    name: "Uma Lewis",
    email: "uma@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 22,
    name: "Victor Lee",
    email: "victor@example.com",
    role: "Editor",
    status: "Active",
  },
  {
    id: 23,
    name: "Wendy Walker",
    email: "wendy@example.com",
    role: "Viewer",
    status: "Inactive",
  },
  {
    id: 24,
    name: "Xander Hall",
    email: "xander@example.com",
    role: "Admin",
    status: "Active",
  },
  {
    id: 25,
    name: "Yara Allen",
    email: "yara@example.com",
    role: "Editor",
    status: "Active",
  },
];

const STATUS_STYLES: Record<string, string> = {
  Active: "bg-green-50 text-green-700 border border-green-200",
  Inactive: "bg-grey-100 text-grey-300 border border-grey-200",
};

const ROLE_STYLES: Record<string, string> = {
  Admin: "bg-primary-100 text-primary-500 border border-primary-200",
  Editor: "bg-amber-50 text-amber-700 border border-amber-200",
  Viewer: "bg-white-200 text-dark-200 border border-grey-100",
};

const COLUMNS: Column<User>[] = [
  { key: "id", label: "ID", sortable: true, width: 60, align: "center" },
  { key: "name", label: "Name", sortable: true },
  { key: "email", label: "Email", sortable: true },
  {
    key: "role",
    label: "Role",
    sortable: true,
    showFilter: true,
    render: (value) => (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_STYLES[value as string] ?? ""}`}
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
    render: (value) => (
      <span
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[value as string] ?? ""}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${value === "Active" ? "bg-green-500" : "bg-grey-300"}`}
        />
        {value as string}
      </span>
    ),
  },
];

export default function Home() {
  return (
    <main className="p-8 min-h-screen bg-white-150 dark:bg-slate-950 transition-colors duration-200">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-dark-300 dark:text-slate-100">
          AdvancedTable Demo
        </h1>
        <p className="text-sm text-grey-300 mt-1 dark:text-slate-400">
          {SAMPLE_DATA.length} users · sorting, filtering, pagination &amp;
          column resizing
        </p>
      </div>
      <AdvancedTable<User>
        data={SAMPLE_DATA}
        columns={COLUMNS}
        defaultPageSize={10}
        pagination
        sortable
        resizable
      />
    </main>
  );
}
