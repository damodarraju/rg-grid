import { useMemo } from "react";
import Link from "next/link";
import AdvancedTable from "@/components/advancedTable";
import { aiPromptPlugin } from "@/plugins/aiPromptPlugin";
import {
  createCustomerDataset,
  customerColumns,
  type CustomerRow,
} from "@/demo/aiPromptDemoData";

export default function AIPromptLocalPage() {
  const customers = useMemo(() => createCustomerDataset(600), []);
  const promptPlugin = useMemo(() => aiPromptPlugin<CustomerRow>(), []);

  return (
    <div className="min-h-screen bg-white-100 py-8">
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-semibold text-dark-300">
            RGGrid Local NLQ Demo
          </h1>
          <Link href="/ai-prompt-demo" className="text-xs sm:text-sm text-primary-500">
            Back to demo menu
          </Link>
        </div>

        <p className="mt-2 text-sm text-grey-300">
          Parser-only natural language queries on {customers.length} local rows.
        </p>
        <p className="mt-2 text-xs text-grey-300">
          Try: "Show top customers by revenue", "Customers from Germany",
          "Revenue &gt; 10000", "Group by country then customer", "Total revenue by
          country".
        </p>

        <div className="mt-6">
          <AdvancedTable
            data={customers}
            columns={customerColumns}
            plugins={[promptPlugin]}
            defaultPageSize={25}
            pagination
            sortable
          />
        </div>
      </main>
    </div>
  );
}

