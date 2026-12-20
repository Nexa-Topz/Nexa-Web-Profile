import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled by fallback UI
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6 text-center"
          style={{
            backgroundColor: '#050814',
            color: '#f1f5f9',
          }}
        >
          <div
            className="max-w-sm w-full p-8 rounded-2xl border space-y-4"
            style={{
              backgroundColor: '#0b1224',
              borderColor: '#1c2b4a',
            }}
          >
            <h1 className="text-xl font-semibold tracking-tight">Something went wrong</h1>
            <p className="text-sm" style={{ color: '#94a3b8' }}>
              Please refresh the page to restore the site.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-lg cursor-pointer"
              style={{
                backgroundColor: '#00e5ff',
                color: '#04101a',
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
