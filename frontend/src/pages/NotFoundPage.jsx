import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card-latte" style={{ maxWidth: 460, textAlign: 'center', padding: 36, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <span className="mono eyebrow">404 · Table Not Found</span>
        <h1 style={{ fontSize: 34 }}>This corner isn&apos;t on the menu.</h1>
        <p className="muted" style={{ fontSize: 14.5 }}>
          The page you tried to visit doesn&apos;t exist or may have moved.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', paddingTop: 6 }}>
          <Link to="/" className="btn btn-primary">
            <ArrowLeft size={15} /> Back to home
          </Link>
          <Link to="/auth" className="btn btn-secondary">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
