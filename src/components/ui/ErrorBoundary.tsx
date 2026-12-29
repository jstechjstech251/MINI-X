import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected startup error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('MINI X runtime boundary caught error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('minix_last_screen');
      window.localStorage.removeItem('minix_last_hub');
      window.localStorage.removeItem('minix_last_route_ts');
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full bg-[#070312] text-[#F8F6FC] flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-[28px] p-[1.5px] bg-gradient-to-br from-[#F5B727]/75 via-[#9D2CF5]/50 to-[#3A1D72]">
          <div className="rounded-[26.5px] bg-[#120826] p-6 text-center space-y-4">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-[#2A1452] border border-[#F5B727]/45 flex items-center justify-center text-[#FFE066]">
              <AlertTriangle className="h-7 w-7" />
            </div>

            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-[#F8F6FC]">
                Something went wrong
              </h1>
              <p className="text-xs text-[#C3B8DE] leading-relaxed">
                MINI X ran into a display error. Reload to continue cleanly.
              </p>
            </div>

            {this.state.errorMessage && (
              <div className="rounded-xl bg-[#0A0418] border border-red-400/25 px-3 py-2.5 text-left">
                <p className="font-mono text-[11px] text-red-200 break-words leading-snug">
                  {this.state.errorMessage}
                </p>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full min-h-[48px] px-5 rounded-2xl gold-gradient-bg text-[#110820] text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reload App</span>
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#1D103B] border border-purple-300/25 text-xs font-medium text-[#D6CDEF] cursor-pointer"
              >
                Reset Screen &amp; Reload
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
