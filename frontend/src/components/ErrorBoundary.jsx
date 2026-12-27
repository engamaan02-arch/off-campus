import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error, info) {
    // Surface cleanly in dev tools without exposing stack traces in UI
    console.error('OffCampus UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
          <div className="card" style={{ maxWidth: 460, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="brand-logo" style={{ width: 46, height: 46, fontSize: 22, margin: '0 auto' }}>O</div>
            <h1 style={{ fontSize: 26 }}>Something spilled at the cafe.</h1>
            <p className="muted" style={{ fontSize: 14 }}>{this.state.message}</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn btn-primary" onClick={() => window.location.reload()}>
                Reload page
              </button>
              <a className="btn btn-secondary" href="/">
                Go home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
