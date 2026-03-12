import Link from "next/link";

const DEMOS = [
  {
    href: "/demo/ask-your-data",
    title: "Ask Your Data (Light)",
    description:
      "Light-mode demo with Ask-your-data search, model + scope controls, and 500-row dataset actions (charts, explain, insights).",
  },
  {
    href: "/demo/ai-query",
    title: "AI Query Demo",
    description:
      "Schema-aware AI query engine with OpenAI/Groq/Gemini/HuggingFace provider support.",
  },
  {
    href: "/demo/nlq-query",
    title: "Search + AI Toggle",
    description:
      "Single query bar that switches between global search and AI analytics queries.",
  },
  {
    href: "/demo/insights",
    title: "Insights Demo",
    description:
      "Manual insights/anomaly run (z-score) and chart generation from the current grid result.",
  },
];

export default function DemoIndexPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-semibold text-slate-900">RG Grid Analytics Demos</h1>
      <p className="mt-2 text-sm text-slate-600">
        AI-native demo pages built on top of the `RGGrid` component.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {DEMOS.map((demo) => (
          <Link
            key={demo.href}
            href={demo.href}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow"
          >
            <h2 className="text-lg font-semibold text-slate-900">{demo.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{demo.description}</p>
            <div className="mt-4 text-sm font-medium text-blue-600">Open demo</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
