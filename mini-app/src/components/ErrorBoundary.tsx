import { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: unknown) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 16, color: '#111', background: '#fff', minHeight: '100vh', fontFamily: 'system-ui' }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>App crashed</h2>
          <p style={{ fontSize: 14, marginBottom: 12 }}>{this.state.error.message}</p>
          <pre style={{ fontSize: 11, whiteSpace: 'pre-wrap', overflow: 'auto', background: '#f4f4f4', padding: 8, borderRadius: 4 }}>
            {this.state.error.stack}
          </pre>
          <button
            onClick={() => window.location.reload()}
            style={{ marginTop: 12, padding: '8px 16px', fontSize: 14, background: '#0088cc', color: 'white', border: 0, borderRadius: 4 }}
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
