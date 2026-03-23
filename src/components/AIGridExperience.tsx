import type {
  AdvancedTableProps as RGGridProps,
  Column,
} from "./advancedTable";
import React, { useCallback, useMemo, useState } from "react";
import type { AIClientEndpoints } from "../ai/client";
import {
  buildAIGridPromptGroups,
  buildAIGridStats,
  type AIPromptGroup,
  type AIStatCard,
} from "../ai/experiencePresets";
import {
  AIEnhancedGrid,
  type AIEnhancedGridUIOptions,
} from "./AIEnhancedGrid";
import type { AICommandBarProps } from "./AICommandBar";

type AnyRow = Record<string, unknown>;

export interface AIGridExperienceHeader {
  eyebrow?: string;
  title?: string;
  description?: string;
  badgeTitle?: string;
  badgeDescription?: string;
}

interface BuildContext<T extends AnyRow> {
  data: T[];
  columns: Column<T>[];
}

type PromptGroupsProp<T extends AnyRow> =
  | AIPromptGroup[]
  | ((context: BuildContext<T>) => AIPromptGroup[]);
type StatsProp<T extends AnyRow> =
  | AIStatCard[]
  | ((context: BuildContext<T>) => AIStatCard[]);

export interface AIGridExperienceProps<T extends AnyRow> {
  data: T[];
  columns: Column<T>[];
  baseProps?: Partial<RGGridProps<T>>;
  endpoints?: AIClientEndpoints;
  commandBarProps?: Omit<AICommandBarProps, "onSubmit" | "onRetry">;
  aiUI?: AIEnhancedGridUIOptions;
  externalPromptResetDelayMs?: number;
  promptGroups?: PromptGroupsProp<T>;
  stats?: StatsProp<T>;
  header?: AIGridExperienceHeader;
  showHeader?: boolean;
  showStats?: boolean;
  showPromptDeck?: boolean;
  showMobilePromptRow?: boolean;
  pageClassName?: string;
  shellClassName?: string;
  headerClassName?: string;
  sidebarClassName?: string;
  gridCardClassName?: string;
  aiGridClassName?: string;
  promptDeckTitle?: string;
  promptDeckDescription?: string;
}

const DEFAULT_HEADER: Required<AIGridExperienceHeader> = {
  eyebrow: "AI Demo",
  title: "Revenue Intelligence Grid",
  description:
    "Use natural language to transform the grid, generate insights, and apply rule suggestions.",
  badgeTitle: "Demo Ready",
  badgeDescription:
    "Sorting, grouping, filtering, rule flags, insights, and column reorder",
};

interface PromptDockProps {
  promptGroups: AIPromptGroup[];
  onSelect: (prompt: string) => void;
  title: string;
  description: string;
}

function PromptDock({
  promptGroups,
  onSelect,
  title,
  description,
}: PromptDockProps) {
  return (
    <div className="h-full overflow-y-auto pr-1">
      <div className="rounded-sm border border-slate-200 bg-white p-3">
        <header className="mb-3 border-b border-slate-100 pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            {title}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {description}
          </p>
        </header>

        <div className="space-y-3">
          {promptGroups.map((group, index) => (
            <section
              key={group.title}
              className={index > 0 ? "border-t border-slate-100 pt-3" : ""}
            >
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {group.title}
              </p>
              <div className="space-y-1.5">
                {group.prompts.map((entry) => (
                  <button
                    key={entry.prompt}
                    type="button"
                    onClick={() => onSelect(entry.prompt)}
                    className="w-full rounded-sm border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AIGridExperience<T extends AnyRow>({
  data,
  columns,
  baseProps,
  endpoints,
  commandBarProps,
  aiUI,
  externalPromptResetDelayMs = 0,
  promptGroups,
  stats,
  header,
  showHeader = true,
  showStats = true,
  showPromptDeck = true,
  showMobilePromptRow = true,
  pageClassName = "ai-demo-page h-screen overflow-hidden bg-[#f4f7fb] p-4 md:p-6",
  shellClassName = "relative mx-auto flex h-full max-w-[1720px] flex-col gap-4",
  headerClassName = "rounded-sm border border-slate-200 bg-white p-5",
  sidebarClassName = "hidden min-h-0 xl:block",
  gridCardClassName = "rounded-sm border border-slate-200 bg-white p-3",
  aiGridClassName = "ai-demo-grid h-full min-h-0",
  promptDeckTitle = "Prompt Deck",
  promptDeckDescription = "Click any prompt to run it instantly in the AI command bar.",
}: AIGridExperienceProps<T>) {
  const [externalPrompt, setExternalPrompt] = useState<string | undefined>();

  const resolvedHeader = { ...DEFAULT_HEADER, ...header };

  const resolvedStats = useMemo(() => {
    if (typeof stats === "function") return stats({ data, columns });
    if (Array.isArray(stats)) return stats;
    return buildAIGridStats(data, columns);
  }, [columns, data, stats]);

  const resolvedPromptGroups = useMemo(() => {
    if (typeof promptGroups === "function") return promptGroups({ data, columns });
    if (Array.isArray(promptGroups)) return promptGroups;
    return buildAIGridPromptGroups(data, columns);
  }, [columns, data, promptGroups]);

  const handleSelectPrompt = useCallback(
    (prompt: string) => {
      setExternalPrompt(prompt);
      setTimeout(() => setExternalPrompt(undefined), externalPromptResetDelayMs);
    },
    [externalPromptResetDelayMs],
  );

  return (
    <div className={pageClassName}>
      <div className={shellClassName}>
        {showHeader && (
          <header className={headerClassName}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                  {resolvedHeader.eyebrow}
                </p>
                <h1 className="mt-1 text-2xl font-semibold leading-tight text-slate-900 md:text-3xl">
                  {resolvedHeader.title}
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {resolvedHeader.description}
                </p>
              </div>
              <div className="rounded-sm border border-slate-200 bg-slate-50 px-4 py-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  {resolvedHeader.badgeTitle}
                </p>
                <p className="text-xs text-slate-600">
                  {resolvedHeader.badgeDescription}
                </p>
              </div>
            </div>

            {showStats && resolvedStats.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
                {resolvedStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-sm border border-slate-200 bg-white px-3 py-2.5"
                  >
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      {stat.label}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </header>
        )}

        <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]">
          {showPromptDeck && (
            <aside className={sidebarClassName}>
              <PromptDock
                promptGroups={resolvedPromptGroups}
                onSelect={handleSelectPrompt}
                title={promptDeckTitle}
                description={promptDeckDescription}
              />
            </aside>
          )}

          <main className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto pr-1">
            {showMobilePromptRow && showPromptDeck && (
              <section className="xl:hidden">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {resolvedPromptGroups
                    .flatMap((group) => group.prompts)
                    .map((entry) => (
                      <button
                        key={entry.prompt}
                        type="button"
                        onClick={() => handleSelectPrompt(entry.prompt)}
                        className="whitespace-nowrap rounded-sm border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        {entry.label}
                      </button>
                    ))}
                </div>
              </section>
            )}

            <div className={gridCardClassName}>
              <div className={aiGridClassName}>
                <AIEnhancedGrid
                  data={data}
                  columns={columns}
                  baseProps={baseProps}
                  externalPrompt={externalPrompt}
                  endpoints={endpoints}
                  commandBarProps={commandBarProps}
                  ui={aiUI}
                />
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
