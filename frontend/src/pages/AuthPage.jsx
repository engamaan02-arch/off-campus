import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck, Coffee, Sparkles, CalendarCheck2, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = ['signup', 'forgot', 'reset'].includes(params.get('mode')) ? params.get('mode') : 'login';
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const { signIn, signUp, demoSignIn, requestPasswordReset, updatePassword, demoEnabled, backendMode } = useAuth();
  const navigate = useNavigate();

  const routeAfterAuth = (profile) => {
    if (!profile) return;
    if (profile.role === 'admin') navigate('/admin');
    else if (profile.role === 'event_manager') navigate('/organizer');
    else if (!profile.onboarding_completed) navigate('/onboarding');
    else navigate('/student');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email);
        setNotice('Password reset link sent! Check your inbox to pick a new password.');
        return;
      }
      if (mode === 'reset') {
        await updatePassword(password);
        setNotice('Password updated! You can sign in now.');
        setMode('login');
        setPassword('');
        return;
      }
      const profile =
        mode === 'signup'
          ? await signUp({ email, password, full_name: fullName, display_name: displayName })
          : await signIn(email, password);
      routeAfterAuth(profile);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (role) => {
    setError('');
    setBusy(true);
    try {
      const profile = await demoSignIn(role);
      routeAfterAuth(profile);
    } catch (err) {
      setError(err.message || 'Demo sign-in unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
      {/* Editorial left panel */}
      <div
        style={{
          background: 'var(--espresso)',
          color: '#f6f1e9',
          padding: 'clamp(28px, 5vw, 56px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 32,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/" className="brand-mark" style={{ padding: 0 }}>
            <div className="brand-logo" style={{ background: '#f6f1e9', color: 'var(--espresso)' }}>O</div>
            <span className="brand-name" style={{ color: '#f6f1e9' }}>OffCampus</span>
          </Link>
          <Link to="/" style={{ fontSize: 13, color: '#d8c9b8', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ArrowLeft size={14} /> Home
          </Link>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 440 }}>
          <span className="mono" style={{ fontSize: 11.5, color: '#e2a386', letterSpacing: '0.14em' }}>
            SMALL-BATCH STUDENT TABLES
          </span>
          <h1 style={{ fontSize: 'clamp(34px, 4vw, 48px)', color: '#fffdf9', lineHeight: 1.08 }}>
            Good coffee tastes better across campuses.
          </h1>
          <p style={{ color: '#d6c8b8', fontSize: 15.5, lineHeight: 1.6 }}>
            Sign in with your email to complete your 4-step cafe profile, verify your student ID, and join
            this week&apos;s curated cohorts across Pune.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5, color: '#e4d8ca' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} color="#9bc19d" /> Private ID storage with short-lived admin previews
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Coffee size={16} color="#e2a386" /> Explainable matches tailored to your social vibe
          </span>
        </div>
      </div>

      {/* Form right panel */}
      <div style={{ display: 'grid', placeItems: 'center', padding: 'clamp(24px, 5vw, 56px)' }}>
        <div className="card" style={{ width: '100%', maxWidth: 440, padding: 30, boxShadow: 'var(--shadow-sm)' }}>
          {(mode === 'login' || mode === 'signup') && (
            <div style={{ display: 'flex', gap: 6, background: 'var(--bg-latte-soft)', padding: 4, borderRadius: 999, marginBottom: 22 }}>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
              >
                Sign in
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'signup' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
              >
                Create account
              </button>
            </div>
          )}

          <h2 style={{ fontSize: 26, marginBottom: 4 }}>
            {mode === 'login'
              ? 'Welcome back'
              : mode === 'signup'
                ? 'Reserve your seat'
                : mode === 'forgot'
                  ? 'Reset your password'
                  : 'Set a new password'}
          </h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 20 }}>
            {mode === 'login'
              ? 'Step back into your active cafe groups and RSVPs.'
              : mode === 'signup'
                ? 'Takes under 2 minutes—you can edit your vibe anytime.'
                : mode === 'forgot'
                  ? 'Enter your email and we will send a secure reset link.'
                  : 'Choose a strong password with at least 6 characters.'}
          </p>

          {error && (
            <div className="alert alert-clay" style={{ marginBottom: 16 }}>
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="alert alert-sage" style={{ marginBottom: 16 }}>
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'signup' && (
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label>Full name</label>
                  <input
                    className="input"
                    required
                    placeholder="Ananya Kulkarni"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Display name</label>
                  <input
                    className="input"
                    placeholder="Ananya"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
              </div>
            )}

            {mode !== 'reset' && (
              <div className="field">
                <label>Email address</label>
                <input
                  className="input"
                  type="email"
                  required
                  placeholder="you@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label>{mode === 'reset' ? 'New password' : 'Password'}</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}
                      style={{ background: 'none', border: 'none', padding: 0, fontSize: 12, color: 'var(--terracotta)', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  className="input"
                  type="password"
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}

            <button className="btn btn-primary btn-lg" type="submit" disabled={busy} style={{ marginTop: 6, width: '100%' }}>
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Continue to onboarding'
                    : mode === 'forgot'
                      ? 'Send reset link'
                      : 'Update password'}
              <ArrowRight size={16} />
            </button>

            {(mode === 'forgot' || mode === 'reset') && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
              >
                ← Back to sign in
              </button>
            )}
          </form>

          {demoEnabled && backendMode !== 'supabase' && (
            <>
              <div className="divider" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--slate)' }}>
                  Quick local preview roles (VITE_DEMO_MODE)
                </div>
                <div className="grid-2" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('student')}>
                    <Sparkles size={14} color="var(--sage)" /> Verified Student
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('pending_student')}>
                    <ShieldCheck size={14} color="var(--ochre)" /> Pending Student
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('event_manager')}>
                    <CalendarCheck2 size={14} color="var(--terracotta)" /> Organizer
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('admin')}>
                    <LayoutDashboard size={14} color="var(--espresso)" /> Admin
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="divider" />
          <div style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--slate)' }}>
            Hosting cafe meetups?{' '}
            <Link to="/partner" style={{ color: 'var(--terracotta)', fontWeight: 600 }}>
              Apply as Cafe Organizer →
            </Link>
          </div>
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--slate-light)', marginTop: 10, display: 'flex', justifyContent: 'center', gap: 12 }}>
            <Link to="/privacy">Privacy</Link>
            <span>·</span>
            <Link to="/terms">Terms</Link>
            <span>·</span>
            <Link to="/safety">Safety</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
