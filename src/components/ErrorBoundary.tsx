import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#070709] text-[#f4f4f6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0f0f13] border border-[#23232b] rounded p-6 space-y-4">
            <h1 className="text-lg font-semibold text-[#f4f4f6]">Something went wrong</h1>
            <p className="text-xs text-[#9898a6] break-words leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold bg-[#00a8ff] hover:bg-[#0094e0] text-[#070709] rounded cursor-pointer"
            >
              Reload DOMEDIT
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
