import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlaneTransition } from '../components/PlaneTransition';

const CAROUSEL_SLIDES = [
  {
    eyebrow: 'Discover Campuses',
    headline: 'Your campus is just the beginning.',
    description: 'Discover students and communities beyond your own college.',
    image: '/images/campus-courtyard.jpg',
    alt: 'Students walking across a sunlit university campus courtyard',
    pill: '12+ colleges across Pune',
    tone: '#BDBB7C',
  },
  {
    eyebrow: 'Campus Match',
    headline: 'Find people on your wavelength.',
    description: 'Discover students who share your interests, hobbies and passions.',
    image: '/images/hero-cafe-table.jpg',
    alt: 'Diverse college students socializing at a warm cafe courtyard table',
    pill: 'Live similarity reveal',
    tone: '#CA827C',
    showMatchPreview: true,
  },
  {
    eyebrow: 'Discover Communities',
    headline: "There's a community for everyone.",
    description: 'Explore communities based on your interests and find people who enjoy the same things.',
    image: '/images/community-study.jpg',
    alt: 'Students collaborating in a bright creative studio cafe',
    pill: 'Interest-based circles',
    tone: '#83C5CC',
  },
  {
    eyebrow: 'Explore Events',
    headline: 'More experiences. More connections.',
    description: 'Find events, activities and experiences happening across campuses.',
    image: '/images/event-gathering.jpg',
    alt: 'Evening outdoor student gathering under warm string lights',
    pill: 'Weekly curated meetups',
    tone: '#D795B8',
  },
  {
    eyebrow: 'Opportunities',
    headline: 'Grow beyond your campus.',
    description: 'Discover opportunities, collaborations and experiences that help you grow.',
    image: '/images/opportunities-studio.jpg',
    alt: 'Students collaborating on projects and ideas in an airy sunlit studio',
    pill: 'Projects & workshops',
    tone: '#E4BD8B',
  },
];

const SLIDE_INTERVAL_MS = 3200;

function formatAuthError(rawMessage) {
  const msg = String(rawMessage || '').trim();
  const lower = msg.toLowerCase();
  if (
    lower.includes('password should contain at least one character') ||
    lower.includes('weak_password') ||
    lower.includes('password should be at least')
  ) {
    return 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol.';
  }
  if (lower.includes('password is known to be weak')) {
    return 'That password is too common. Please choose a stronger password with a mix of letters, numbers, and symbols.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  return msg || 'Authentication failed. Please try again.';
}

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
  const [showPassword, setShowPassword] = useState(false);

  // Carousel state
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const { signIn, signUp, demoSignIn, requestPasswordReset, updatePassword, demoEnabled, backendMode } = useAuth();
  const { flyTo } = usePlaneTransition();
  const navigate = useNavigate();

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, slideIdx]);

  const goPrev = () => setSlideIdx((prev) => (prev - 1 + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length);
  const goNext = () => setSlideIdx((prev) => (prev + 1) % CAROUSEL_SLIDES.length);

  const routeAfterAuth = (profile) => {
    if (!profile) return;
    if (profile.role === 'admin') navigate('/admin');
    else if (profile.role === 'event_manager') navigate('/organizer');
    else if (!profile.onboarding_completed) {
      const firstName = (profile.display_name || profile.full_name || '').trim().split(/\s+/)[0];
      flyTo('/onboarding', {
        eyebrow: 'All set · Welcome aboard',
        title: firstName ? `Taking off, ${firstName}` : 'Taking off to onboarding',
        subtitle: 'Preparing your Campus Connect profile…',
      });
    } else navigate('/student');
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
      setError(formatAuthError(err.message));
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

  const current = CAROUSEL_SLIDES[slideIdx];

  return (
    <div className="auth-split">
      {/* Left: Travora-Inspired Editorial Visual Carousel */}
      <div
        className="auth-carousel-wrap"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="auth-carousel" aria-roledescription="carousel" aria-label="Campus Connect highlights">
          {CAROUSEL_SLIDES.map((slide, idx) => (
            <div
              key={slide.eyebrow}
              className={`auth-slide-bg ${idx === slideIdx ? 'active' : ''}`}
              aria-hidden={idx !== slideIdx}
            >
              <img src={slide.image} alt={slide.alt} />
            </div>
          ))}
          <div className="auth-slide-scrim" />

          {/* Top Bar */}
          <div className="auth-carousel-top" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <Link to="/" className="brand-mark" style={{ padding: 0 }}>
              <div className="brand-logo" style={{ background: 'rgba(255,255,255,0.95)', border: 'none' }}>
                <span className="brand-logo-dots" />
              </div>
              <span className="brand-name" style={{ color: '#fff', textShadow: '0 1px 8px rgba(0,0,0,0.22)' }}>
                Campus Connect
              </span>
            </Link>
            <Link to="/" className="badge badge-glass" style={{ padding: '6px 13px' }}>
              <ArrowLeft size={13} /> Home
            </Link>
          </div>

          {/* Bottom Storytelling Copy + Controls */}
          <div className="auth-carousel-bottom">
            {current.showMatchPreview && (
              <div
                key={`preview-${slideIdx}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 16,
                  padding: '14px 18px',
                  borderRadius: 20,
                  background: 'rgba(255, 252, 248, 0.94)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255,255,255,0.75)',
                  marginBottom: 18,
                  boxShadow: '0 14px 32px -18px rgba(41,40,39,0.35)',
                  animation: 'ccScaleIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                  maxWidth: '100%',
                }}
              >
                <div style={{ position: 'relative', width: 58, height: 58, flexShrink: 0, display: 'grid', placeItems: 'center' }}>
                  <svg width="58" height="58" viewBox="0 0 58 58">
                    <circle cx="29" cy="29" r="24" fill="none" stroke="#E2DAD1" strokeWidth="5" />
                    <circle
                      cx="29"
                      cy="29"
                      r="24"
                      fill="none"
                      stroke="#CA827C"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={150.8}
                      strokeDashoffset={12}
                      transform="rotate(-90 29 29)"
                    />
                  </svg>
                  <span className="font-display" style={{ position: 'absolute', fontSize: 15, fontWeight: 700, color: '#292827' }}>
                    92%
                  </span>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#7F3E38' }}>
                    Same wavelength
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: '#292827', marginTop: 2 }}>
                    Shared: coding/AI · design · cold brew
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: '#DCEEF0', color: '#245D64' }}>COEP × SID</span>
                    <span style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: '#F2E0EA', color: '#783B5C' }}>Music &amp; Art</span>
                  </div>
                </div>
              </div>
            )}

            <div key={slideIdx} className="auth-carousel-copy">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <span
                  className="mono"
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: '#292827',
                    background: current.tone,
                    padding: '4px 11px',
                    borderRadius: 999,
                  }}
                >
                  0{slideIdx + 1} · {current.eyebrow}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'rgba(255,255,255,0.92)',
                    background: 'rgba(255,255,255,0.16)',
                    backdropFilter: 'blur(8px)',
                    padding: '4px 11px',
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.25)',
                  }}
                >
                  {current.pill}
                </span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(34px, 3.8vw, 52px)',
                  lineHeight: 1.05,
                  fontWeight: 500,
                  color: '#ffffff',
                  textShadow: '0 2px 16px rgba(41,40,39,0.25)',
                }}
              >
                {current.headline}
              </h1>

              <p
                style={{
                  marginTop: 12,
                  fontSize: 16.5,
                  color: 'rgba(255,255,255,0.92)',
                  maxWidth: 440,
                  lineHeight: 1.55,
                }}
              >
                {current.description}
              </p>
            </div>

            <div className="auth-carousel-controls">
              <div className="auth-dots" role="tablist" aria-label="Choose slide">
                {CAROUSEL_SLIDES.map((s, idx) => (
                  <button
                    key={s.eyebrow}
                    type="button"
                    role="tab"
                    aria-selected={idx === slideIdx}
                    aria-label={`Slide ${idx + 1}: ${s.eyebrow}`}
                    className={`auth-dot ${idx === slideIdx ? 'active' : ''}`}
                    onClick={() => setSlideIdx(idx)}
                  >
                    {idx === slideIdx && !paused && <span key={slideIdx} className="auth-dot-fill" />}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" className="auth-arrow" onClick={goPrev} aria-label="Previous slide">
                  <ChevronLeft size={18} />
                </button>
                <button type="button" className="auth-arrow" onClick={goNext} aria-label="Next slide">
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Clean, Full-Height Edge-to-Edge Auth Panel */}
      <div className="auth-form-panel">
        <div className="auth-form-inner anim-enter">
          {/* Subtle branding */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <div className="brand-logo" style={{ width: 32, height: 32, borderRadius: 10 }}>
              <span className="brand-logo-dots" />
            </div>
            <span className="font-display" style={{ fontSize: 17, fontWeight: 600, color: 'var(--text-primary)' }}>
              Campus Connect
            </span>
          </div>

          {(mode === 'login' || mode === 'signup') && (
            <div className="seg-tabs" style={{ width: '100%', marginBottom: 22, display: 'flex' }}>
              <button
                type="button"
                className={`seg-tab ${mode === 'login' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
              >
                Sign in
              </button>
              <button
                type="button"
                className={`seg-tab ${mode === 'signup' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
              >
                Create account
              </button>
            </div>
          )}

          <h2 style={{ fontSize: 28, marginBottom: 6 }}>
            {mode === 'login'
              ? 'Welcome back! 👋'
              : mode === 'signup'
                ? 'Start your journey! ✨'
                : mode === 'forgot'
                  ? 'Reset your password'
                  : 'Set a new password'}
          </h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 20 }}>
            {mode === 'login'
              ? 'Step back into your communities, campus circles, and events.'
              : mode === 'signup'
                ? 'Create your student profile in under two minutes.'
                : mode === 'forgot'
                  ? 'Enter your email and we will send a secure reset link.'
                  : 'Choose a strong password with uppercase, lowercase, a number, and a symbol.'}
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
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Display name</label>
                  <input
                    className="input"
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
                      style={{ background: 'none', border: 'none', padding: 0, fontSize: 12, color: 'var(--coral-deep)', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'login' ? 6 : 8}
                    style={{ paddingRight: 42 }}
                    placeholder={
                      mode === 'login'
                        ? 'Enter your password'
                        : '8+ chars with uppercase, lowercase, number & symbol'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      padding: 4,
                      display: 'grid',
                      placeItems: 'center',
                      color: 'var(--slate)',
                      cursor: 'pointer',
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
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

          {/* Subtle Product Feature Trio */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20, justifyContent: 'center', fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Compass size={13} color="var(--olive-deep)" /> Campuses
            </span>
            <span>·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={13} color="var(--coral-deep)" /> Connections
            </span>
            <span>·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={13} color="var(--cyan-deep)" /> Communities
            </span>
          </div>

          {demoEnabled && backendMode !== 'supabase' && (
            <>
              <div className="divider" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                  Quick local preview roles
                </div>
                <div className="grid-2" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('student')}>
                    <Sparkles size={13.5} color="var(--olive-deep)" /> Verified Student
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('pending_student')}>
                    <ShieldCheck size={13.5} color="var(--apricot-deep)" /> Pending Student
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('event_manager')}>
                    <CalendarCheck2 size={13.5} color="var(--coral-deep)" /> Event Manager
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleDemo('admin')}>
                    <LayoutDashboard size={13.5} color="var(--pink-deep)" /> Admin
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="divider" />
          <div style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--text-secondary)' }}>
            Hosting student meetups?{' '}
            <Link to="/partner" style={{ color: 'var(--coral-deep)', fontWeight: 600 }}>
              Apply as Event Partner →
            </Link>
          </div>
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 10, display: 'flex', justifyContent: 'center', gap: 12 }}>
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
