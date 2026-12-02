import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { TapnexLogo } from './TapnexLogo';

interface ErrorBoundaryProps {
  children: ReactNode;
  brandName?: string;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

function isLikelyChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const text = `${error.name} ${error.message}`.toLowerCase();
  return (
    text.includes('chunkloaderror') ||
    text.includes('loading chunk') ||
    text.includes('failed to fetch dynamically imported module') ||
    text.includes('importing a module script failed') ||
    text.includes('dynamically imported module')
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    isChunkError: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isLikelyChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('TAPNEXX UI error boundary caught:', error.message, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false });
    }
  }

  private handleTryAgain = () => {
    if (this.state.isChunkError && typeof window !== 'undefined') {
      // Failed dynamic ESM imports are cached by browsers until reload
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, isChunkError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const brand = this.props.brandName || 'TAPNEXX';

    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
        <header className="bg-white border-b border-slate-200 px-5 h-14 flex items-center justify-center">
          <TapnexLogo brandName={brand} compact />
        </header>
        <main className="flex-1 flex items-center justify-center p-5">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
            <h1 className="text-xl font-bold text-[#101827]">
              Something went wrong loading this page
            </h1>
            <p className="text-sm text-[#4C586B] leading-relaxed">
              {this.state.isChunkError
                ? 'A required part of the page could not be downloaded on your current connection. Tap Try Again to reload cleanly.'
                : 'An unexpected display error occurred. Tap Try Again to continue.'}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={this.handleTryAgain}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#35C6D9]" />
                <span>Try Again</span>
              </button>
            </div>
          </div>
        </main>
        <footer className="py-5 text-center text-xs text-[#8793A5]">
          {brand} · One Tap. Endless Possibilities.
        </footer>
      </div>
    );
  }
}
