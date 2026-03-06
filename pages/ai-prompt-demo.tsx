import Link from "next/link";

export default function AIPromptDemoHomePage() {
  return (
    <div className="min-h-screen bg-white-100 py-10">
      <main className="mx-auto max-w-4xl px-4 sm:px-6">
        <h1 className="text-2xl sm:text-3xl font-semibold text-dark-300">
          RGGrid Prompt Demos
        </h1>
        <p className="mt-2 text-sm text-grey-300">
          Compare two separate table demos: local NLQ parser vs AI-backed prompt
          interpretation.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            href="/ai-prompt-local"
            className="rounded-xl border border-grey-100 bg-white p-5 hover:border-primary-300 transition-colors"
          >
            <h2 className="text-lg font-semibold text-dark-300">Local NLQ</h2>
            <p className="mt-2 text-sm text-grey-300">
              Uses parser-only `aiPromptPlugin()` with no AI API calls.
            </p>
          </Link>

          <Link
            href="/ai-prompt-ai"
            className="rounded-xl border border-grey-100 bg-white p-5 hover:border-primary-300 transition-colors"
          >
            <h2 className="text-lg font-semibold text-dark-300">AI-backed</h2>
            <p className="mt-2 text-sm text-grey-300">
              Uses provider-based interpretation through `/api/ai-complete`.
            </p>
          </Link>
        </div>
      </main>
    </div>
  );
}
