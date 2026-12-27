import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Coffee, MapPin, ShieldCheck, Sparkles, Users, Calendar } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatEventDate } from '../lib/constants';

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);

  useEffect(() => {
    api.publicEvents().then((d) => setEvents(d.events || [])).catch(() => {});
  }, []);

  const homePath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'event_manager'
        ? '/organizer'
        : user?.onboarding_completed
          ? '/student'
          : '/onboarding';

  return (
    <div style={{ minHeight: '100vh' }}>
      <header className="landing-nav">
        <Link to="/" className="brand-mark" style={{ padding: 0 }}>
          <div className="brand-logo">O</div>
          <div>
            <span className="brand-name">OffCampus</span>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link to="/partner" className="btn btn-ghost">Partner with us</Link>
          {user ? (
            <button className="btn btn-primary" onClick={() => navigate(homePath)}>
              Open dashboard <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <Link to="/auth" className="btn btn-ghost">Sign in</Link>
              <Link to="/auth?mode=signup" className="btn btn-primary">
                Join a table <ArrowRight size={15} />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="landing-section" style={{ paddingTop: 28 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 36,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Coffee size={14} /> Cross-college cafe circles · Pune
            </span>

            <h1
              style={{
                fontSize: 'clamp(40px, 5.6vw, 66px)',
                lineHeight: 1.03,
                fontWeight: 600,
                color: 'var(--espresso)',
              }}
            >
              Meet curious minds <em style={{ fontStyle: 'italic', color: 'var(--terracotta)' }}>beyond</em> your own campus gate.
            </h1>

            <p className="muted" style={{ fontSize: 17, maxWidth: 500, lineHeight: 1.65 }}>
              Every week we verify college IDs and match 4–6 students from different Pune colleges around
              shared interests, quiet cafes, and unhurried conversation—never awkward networking rooms.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <Link to={user ? homePath : '/auth?mode=signup'} className="btn btn-primary btn-lg">
                Claim your seat <ArrowRight size={17} />
              </Link>
              <a href="#how-it-works" className="btn btn-secondary btn-lg">
                How matching works
              </a>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, paddingTop: 8, color: 'var(--slate)', fontSize: 13.5 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={16} color="var(--sage)" /> College ID verified
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Users size={16} color="var(--terracotta)" /> 4–6 per cafe table
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={16} color="var(--cocoa)" /> KP · FC Road · Baner
              </span>
            </div>
          </div>

          {/* Editorial Table Card Mockup */}
          <div style={{ position: 'relative' }}>
            <div
              className="card-latte"
              style={{
                padding: 28,
                borderRadius: 26,
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="mono badge badge-espresso">OC-PNQ-2026-01</span>
                <span className="badge badge-sage">92% vibe overlap</span>
              </div>

              <div>
                <h3 style={{ fontSize: 28, lineHeight: 1.15 }}>Koregaon Park Courtyard</h3>
                <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>
                  Blue Tokai Coffee Roasters · Sat, 5:30 PM
                </p>
              </div>

              <div
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 14,
                  padding: 15,
                  fontSize: 13.5,
                  color: 'var(--cocoa)',
                }}
              >
                <span className="eyebrow" style={{ fontSize: 10, display: 'block', marginBottom: 4 }}>
                  Why you matched
                </span>
                4 colleges represented · shared love for <strong>coding/AI &amp; design</strong> · evening chai in a quiet corner.
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                {[
                  ['Ananya K.', 'COEP · Matcha'],
                  ['Rohan N.', 'PICT · Filter Coffee'],
                  ['Tara M.', 'SID · Cold Brew'],
                  ['Zoya S.', 'Cummins · Cold Brew'],
                ].map(([n, sub]) => (
                  <div
                    key={n}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--espresso)' }}>{n}</div>
                    <div style={{ fontSize: 12, color: 'var(--slate)' }}>{sub}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="landing-section">
        <div style={{ marginBottom: 28, maxWidth: 580 }}>
          <span className="eyebrow">The ritual</span>
          <h2 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', marginTop: 6 }}>
            Three quiet steps from campus bubble to a real table.
          </h2>
        </div>

        <div className="grid-3">
          {[
            {
              step: '01',
              icon: ShieldCheck,
              title: 'Verify once, stay safe',
              body: 'Upload your college ID to our private review vault. Admins confirm student status before anyone unlocks cohorts or cafe RSVPs.',
            },
            {
              step: '02',
              icon: Sparkles,
              title: 'Share your cafe rhythm',
              body: 'Tell us whether you thrive on deep talks or banter, morning pour-overs or evening chai, quiet corners or lively courtyards.',
            },
            {
              step: '03',
              icon: Coffee,
              title: 'Show up to 4–6 strangers',
              body: 'Get matched with students from different campuses, break the ice in your private group chat, vote Going/Maybe, and meet offline.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 26 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: 'var(--bg-latte)',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'var(--espresso)',
                    }}
                  >
                    <Icon size={19} />
                  </div>
                  <span className="mono muted" style={{ fontSize: 12 }}>{item.step}</span>
                </div>
                <h3 style={{ fontSize: 21 }}>{item.title}</h3>
                <p className="muted" style={{ fontSize: 14.5 }}>{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Upcoming public cafe slots */}
      {events.length > 0 && (
        <section className="landing-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 24 }}>
            <div>
              <span className="eyebrow">This week in Pune</span>
              <h2 style={{ fontSize: 'clamp(26px, 3.2vw, 36px)', marginTop: 6 }}>Open cafe meetup slots</h2>
            </div>
            <Link to="/auth?mode=signup" className="btn btn-secondary">
              Sign in to RSVP <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-2">
            {events.map((ev) => (
              <div key={ev.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-terracotta">₹{ev.budget_band}</span>
                  <span className="muted" style={{ fontSize: 12.5 }}>
                    {ev.rsvp_count}/{ev.capacity} seats
                  </span>
                </div>
                <h3 style={{ fontSize: 21 }}>{ev.title}</h3>
                <p className="muted" style={{ fontSize: 14 }}>{ev.description}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 13, color: 'var(--cocoa)', paddingTop: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={14} color="var(--terracotta)" /> {ev.cafe_name}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Calendar size={14} color="var(--sage)" /> {formatEventDate(ev.event_date)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer
        style={{
          borderTop: '1px solid var(--border)',
          marginTop: 28,
          padding: '28px clamp(20px, 5vw, 64px)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
          color: 'var(--slate)',
          fontSize: 13,
        }}
      >
        <span>© {new Date().getFullYear()} OffCampus · Warm cross-college cafe meetups.</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <Link to="/partner">Partner</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/safety">Safety</Link>
        </div>
      </footer>
    </div>
  );
}
