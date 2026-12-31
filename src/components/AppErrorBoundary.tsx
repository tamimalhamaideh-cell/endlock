import React from 'react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      error: error instanceof Error ? error : new Error(String(error || 'Unexpected error')),
    };
  }

  componentDidCatch(_error: Error, _errorInfo: React.ErrorInfo): void {
    // Captured cleanly by boundary state to prevent a blank white screen
  }

  private handleResetAndContinue = (): void => {
    try {
      const keysToClear = [
        'openrouter_code_verifier',
        'endlock_openrouter_pkce_verifier',
        'endlock_sessions',
        'endlock_studio_autosave_v1',
      ];
      for (const k of keysToClear) {
        try {
          localStorage.removeItem(k);
        } catch {
          // ignore storage errors
        }
        try {
          sessionStorage.removeItem(k);
        } catch {
          // ignore storage errors
        }
      }
      if (typeof window !== 'undefined' && window.location.search) {
        try {
          window.history.replaceState({}, '', window.location.pathname + window.location.hash);
        } catch {
          // ignore URL cleanup error
        }
      }
    } catch {
      // ignore cleanup failures
    }

    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message =
      this.state.error?.message?.trim() ||
      'An unexpected runtime error occurred while rendering the workspace.';

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4 text-[#0F172A]">
        <div className="w-full max-w-md rounded-3xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-[1.5px] shadow-[0_24px_70px_rgba(37,99,235,0.2)]">
          <div className="rounded-[22.5px] bg-white p-6 text-start sm:p-7">
            <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-lg font-extrabold text-white shadow-md">
                !
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Endlock Studio Recovery
                </div>
                <h1 className="text-base font-extrabold text-[#0F172A]">
                  Workspace Recovered Safely
                </h1>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              Something went wrong during the last transition. Your workspace is protected from crashing cleanly:
            </p>

            <div className="mt-3 max-h-36 overflow-auto rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-mono text-[11px] text-rose-900">
              {message}
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={this.handleResetAndContinue}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-xs font-bold text-white shadow-md transition hover:brightness-105"
              >
                <span>🔄 Reset & Continue</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.location.assign(window.location.pathname);
                  } catch {
                    window.location.reload();
                  }
                }}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB]/40"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

export default AppErrorBoundary;
