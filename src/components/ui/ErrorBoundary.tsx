"use client";

import { Component, type ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-casino px-6 text-white">
          <div className="rounded-2xl border border-white/10 bg-black/40 p-8 text-center">
            <h2 className="font-title text-2xl">Something went wrong</h2>
            <p className="mt-3 text-sm text-white/60">
              An unexpected error occurred. Please refresh the page to try again.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="mt-5 rounded-full border border-white/20 px-5 py-2 text-xs uppercase tracking-[0.3em] text-white"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
