import React, { useState } from "react";
import { Input } from "./input";
import type { PromptResult } from "../types/aiPromptTypes";
import { DEFAULT_AI_PROMPT_SUGGESTIONS } from "../types/aiPromptTypes";

export type AIPromptBarProps = {
  onSubmitPrompt: (prompt: string) => Promise<PromptResult>;
  placeholder?: string;
  suggestions?: string[];
  examples?: string[];
};

const DEFAULT_PLACEHOLDER = "Ask about your data...";

const resolveErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return "Unable to apply prompt actions. Try another query.";
};

export const AIPromptBar = ({
  onSubmitPrompt,
  placeholder = DEFAULT_PLACEHOLDER,
  suggestions,
  examples,
}: AIPromptBarProps) => {
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string[]>([]);

  const examplePrompts =
    suggestions && suggestions.length > 0
      ? suggestions
      : examples && examples.length > 0
        ? examples
        : DEFAULT_AI_PROMPT_SUGGESTIONS;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextPrompt = prompt.trim();
    if (!nextPrompt || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await onSubmitPrompt(nextPrompt);
      setFeedback(result.feedback);
    } catch (submitError) {
      setFeedback([]);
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
          aria-label="Ask about your data"
        />
        <button
          type="submit"
          className="h-10 sm:h-11 rounded-lg bg-primary-400 px-4 text-xs sm:text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting || prompt.trim().length === 0}
        >
          {isSubmitting ? "Applying..." : "Apply"}
        </button>
      </form>

      {feedback.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs sm:text-sm text-dark-300">
          {feedback.map((line) => (
            <li key={line} className="flex items-start gap-2">
              <span aria-hidden="true" className="text-green-700">
                ✓
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p className="mt-2 text-xs text-red-200" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-3">
        <p className="text-[11px] sm:text-xs font-semibold text-grey-300 uppercase tracking-wider">
          Suggestions
        </p>
        <ul className="mt-2 space-y-1 text-xs sm:text-sm text-grey-300">
          {examplePrompts.map((example) => (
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
