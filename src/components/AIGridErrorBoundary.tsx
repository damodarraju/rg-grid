import React from "react";

interface AIGridErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class AIGridErrorBoundary extends React.Component<
  React.PropsWithChildren<{ onReset: () => void }>,
  AIGridErrorBoundaryState
> {
  constructor(props: React.PropsWithChildren<{ onReset: () => void }>) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): AIGridErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[AIGrid] Render error caught by boundary:", error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-64 flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            The grid encountered an error while applying AI changes.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              this.props.onReset();
            }}
            className="rounded-sm bg-violet-600 px-4 py-2 text-sm text-white transition-colors hover:bg-violet-700"
          >
            Reset AI state and reload grid
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
