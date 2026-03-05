import React, { useState } from "react";
import { Input } from "./input";
import { DEFAULT_AI_PROMPT_EXAMPLES } from "../types/ai";

export type AIPromptBarProps = {
  onSubmitPrompt: (prompt: string) => Promise<unknown>;
  placeholder?: string;
  examples?: string[];
};

const DEFAULT_PLACEHOLDER = "Search / Ask about your data...";

const resolveErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return "Unable to apply AI actions. Please try another prompt.";
};

export const AIPromptBar = ({
  onSubmitPrompt,
  placeholder = DEFAULT_PLACEHOLDER,
  examples = DEFAULT_AI_PROMPT_EXAMPLES,
}: AIPromptBarProps) => {
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextPrompt = prompt.trim();
    if (!nextPrompt || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmitPrompt(nextPrompt);
    } catch (submitError) {
      setError(resolveErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mb-3 rounded-xl border border-grey-100 bg-white-100 p-3 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <Input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={placeholder}
          className="h-10 sm:h-11 text-sm"
          containerClass="flex-1"
          aria-label="Ask AI about your grid data"
        />
        <button
          type="submit"
          className="h-10 sm:h-11 rounded-lg bg-primary-400 px-4 text-xs sm:text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting || prompt.trim().length === 0}
        >
          {isSubmitting ? "Applying..." : "Apply"}
        </button>
      </form>

      {error ? (
        <p className="mt-2 text-xs text-red-200" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-3">
        <p className="text-[11px] sm:text-xs font-semibold text-grey-300 uppercase tracking-wider">
          Examples
        </p>
        <ul className="mt-2 space-y-1 text-xs sm:text-sm text-grey-300">
          {examples.map((example) => (
            <li key={example} className="flex items-start gap-2">
              <span aria-hidden="true">•</span>
              <button
                type="button"
                className="text-left hover:text-dark-300 transition-colors"
                onClick={() => setPrompt(example)}
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AIPromptBar;
