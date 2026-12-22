import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Root React ErrorBoundary so unexpected runtime exceptions never leave a blank white screen
 * on classroom smartboards or mobile devices. Offers "Reload" and "Reset Saved Data".
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : 'Unexpected application error';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught an error:', error, info);
  }

  private handleReload = () => {
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false, errorMessage: '' });
    }
  };

  private handleResetSavedData = () => {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage access errors in restricted sandboxes
    }
    this.handleReload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        data-testid="error-boundary-screen"
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 text-white p-4"
        style={{ height: 'var(--app-h, 100dvh)' }}
      >
        <div className="w-full max-w-md rounded-3xl bg-slate-900 border-4 border-amber-400 shadow-2xl p-6 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <AlertTriangle className="w-9 h-9" />
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-amber-300">
              Something Went Wrong
            </h1>
            <p className="text-sm text-slate-300 font-semibold leading-relaxed">
              The game ran into an unexpected problem. Reload the page to continue, or reset
              saved data if custom cards or progress became corrupted.
            </p>
          </div>

          <div className="w-full flex flex-col sm:flex-row items-stretch gap-2.5 mt-1">
            <button
              type="button"
              data-testid="error-reload-btn"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-emerald-300 border-b-4 border-b-emerald-700 font-display font-bold text-base shadow-md active:translate-y-0.5 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5 shrink-0" />
              <span>Reload</span>
            </button>

            <button
              type="button"
              data-testid="error-reset-data-btn"
              onClick={this.handleResetSavedData}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white border-2 border-red-300 border-b-4 border-b-red-800 font-display font-bold text-base shadow-md active:translate-y-0.5 cursor-pointer"
            >
              <Trash2 className="w-5 h-5 shrink-0" />
              <span>Reset Saved Data</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
