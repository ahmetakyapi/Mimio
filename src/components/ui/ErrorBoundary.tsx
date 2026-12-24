"use client";

import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly fallback?: ReactNode;
  readonly onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div role="alert" className="mx-auto grid min-h-[60dvh] max-w-sm content-center justify-items-center gap-2 p-6 text-center">
          <h2 className="m-0 text-2xl text-(--color-text-strong)">Bu Ekran Açılamadı</h2>
          <p className="m-0 text-[15px] leading-relaxed text-(--color-text-soft)">
            Kaydettiklerin duruyor. Yeniden dene, olmazsa sayfayı yenile.
          </p>
          <button type="button" className="btn btn-primary btn-lg mt-4" onClick={() => this.setState({ hasError: false, error: null })}>
            Yeniden Dene
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
