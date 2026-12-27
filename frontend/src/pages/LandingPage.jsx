import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Compass,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CAMPUS_DIRECTORY, COMMUNITY_CIRCLES, EDITORIAL_IMAGES, formatEventDate } from '../lib/constants';
import Avatar from '../components/Avatar';
import BrandIntro from '../components/BrandIntro';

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
      <BrandIntro />
      {/* Editorial Header */}
      <header className="landing-nav">
        <Link to="/" className="brand-mark" style={{ padding: 0 }}>
          <div className="brand-logo">
            <span className="brand-logo-dots" />
          </div>
          <span className="brand-name">Campus Connect</span>
        </Link>

        <nav className="landing-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 14, color: 'var(--text-secondary)', fontWeight: 500 }}>
          <a href="#campuses">Campuses</a>
          <a href="#communities">Communities</a>
          <a href="#events">Events</a>
          <Link to="/partner">Partners</Link>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {user ? (
            <button className="btn btn-primary btn-sm" onClick={() => navigate(homePath)}>
              Open dashboard <ArrowRight size={15} />
            </button>
          ) : (
            <>
              <Link to="/auth" className="btn btn-ghost btn-sm">Sign in</Link>
              <Link to="/auth?mode=signup" className="btn btn-accent btn-sm">
                Sign in to RSVP <ArrowRight size={14} />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Asymmetrical Editorial Hero */}
      <section className="landing-section" style={{ paddingTop: 28, paddingBottom: 32 }}>
        <div className="grid-asym" style={{ alignItems: 'center', gap: 'clamp(24px, 3.5vw, 44px)' }}>
          <div className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <span className="badge badge-terracotta" style={{ alignSelf: 'flex-start', padding: '6px 14px' }}>
              <Sparkles size={13} /> Cross-campus social discovery · Pune
            </span>

            <h1 style={{ fontSize: 'clamp(38px, 4.8vw, 64px)', lineHeight: 1.04, fontWeight: 500, letterSpacing: '-0.03em' }}>
              Meet curious minds
              <br />
              <em style={{ fontStyle: 'italic', color: 'var(--coral-deep)', fontWeight: 400 }}>beyond</em>{' '}
              your own
              <br />
              campus gate.
            </h1>

            <p className="muted" style={{ fontSize: 17.5, maxWidth: 510, lineHeight: 1.68 }}>
              A calm, verified digital campus where students discover peers across colleges, join interest-based
              communities, and gather at small-batch cafe tables of four to six.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', paddingTop: 4 }}>
              <Link to={user ? homePath : '/auth?mode=signup'} className="btn btn-primary btn-lg">
                Start exploring <ArrowRight size={17} />
              </Link>
              <a href="#communities" className="btn btn-secondary btn-lg">
                Browse communities
              </a>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, paddingTop: 10, color: 'var(--text-secondary)', fontSize: 13.5 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <ShieldCheck size={16} color="var(--olive-deep)" /> College ID verified
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Users size={16} color="var(--coral-deep)" /> 12+ Pune campuses
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <MessageCircle size={16} color="var(--cyan-deep)" /> Warm group circles
              </span>
            </div>
          </div>

          {/* Composed Editorial Photo Card */}
          <div className="anim-enter anim-enter-delay-2" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="photo-card" style={{ borderRadius: 28 }}>
              <div className="photo-frame" style={{ height: 340 }}>
                <img
                  src={EDITORIAL_IMAGES.heroCafe}
                  alt="Verified students socializing at a sunlit cafe courtyard"
                />
                <div className="photo-overlay-top">
                  <span className="badge badge-glass">
                    <MapPin size={12} /> Koregaon Park · Sat 5:30 PM
                  </span>
                  <span className="badge" style={{ background: 'var(--olive)', color: 'var(--text-primary)' }}>
                    92% match
                  </span>
                </div>
                <div className="photo-overlay-bottom">
                  <div className="mono" style={{ fontSize: 11, opacity: 0.88, letterSpacing: '0.1em' }}>
                    FEATURED CIRCLE · 4 CAMPUSES
                  </div>
                  <div className="font-display" style={{ fontSize: 25, color: '#fff', marginTop: 4, fontWeight: 500 }}>
                    Weekend Builders &amp; Pour-Over Table
                  </div>
                </div>
              </div>
              <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="avatar-stack">
                    {['Ananya K', 'Rohan N', 'Tara M', 'Zoya S'].map((n) => (
                      <Avatar key={n} name={n} size={32} style={{ border: '2px solid #fff' }} />
                    ))}
                  </div>
                  <div style={{ fontSize: 13 }}>
                    <strong>COEP · PICT · SID · Cummins</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Coding/AI, design &amp; indie music</div>
                  </div>
                </div>
                <span className="badge badge-cyan">Active chat</span>
              </div>
            </div>

            {/* Subtle asymmetric dual highlight */}
            <div className="grid-2" style={{ gap: 14 }}>
              <div className="card-latte" style={{ padding: 18 }}>
                <div className="mono" style={{ fontSize: 11, color: 'var(--apricot-deep)', fontWeight: 600 }}>THIS WEEK</div>
                <div className="font-display" style={{ fontSize: 28, marginTop: 4 }}>18+ Tables</div>
                <div className="muted" style={{ fontSize: 12.5 }}>Curated across KP, Baner &amp; FC Road</div>
              </div>
              <div className="card-pink" style={{ padding: 18 }}>
                <div className="mono" style={{ fontSize: 11, color: 'var(--pink-deep)', fontWeight: 600 }}>SAFETY FIRST</div>
                <div className="font-display" style={{ fontSize: 28, marginTop: 4 }}>100% ID</div>
                <div className="muted" style={{ fontSize: 12.5 }}>Manually verified student community</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Manifesto / How It Works */}
      <section className="landing-section">
        <div className="card" style={{ padding: 'clamp(28px, 4vw, 48px)', borderRadius: 28, background: 'var(--bg-card)' }}>
          <div style={{ maxWidth: 620, marginBottom: 32 }}>
            <span className="eyebrow">The Campus Connect ritual</span>
            <h2 style={{ fontSize: 'clamp(28px, 3.8vw, 44px)', marginTop: 8 }}>
              Three unhurried steps from your campus bubble to real belonging.
            </h2>
          </div>

          <div className="grid-3">
            {[
              {
                step: '01',
                icon: ShieldCheck,
                tone: 'olive',
                title: 'Verify once, stay safe',
                body: 'Upload your college ID to our private vault. Admins confirm student status before anyone unlocks communities, chats, or RSVPs.',
              },
              {
                step: '02',
                icon: Compass,
                tone: 'cyan',
                title: 'Discover peers & circles',
                body: 'Explore students from different colleges, join interest-based communities, and share your social rhythm and cafe vibe.',
              },
              {
                step: '03',
                icon: Users,
                tone: 'coral',
                title: 'Meet at curated events',
                body: 'Say hello in your private group chat, vote in attendance polls, grab a QR check-in pass, and meet offline at warm partner cafes.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className={`card-${item.tone}`} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 13,
                        background: 'rgba(255,255,255,0.85)',
                        display: 'grid',
                        placeItems: 'center',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Icon size={19} />
                    </div>
                    <span className="mono muted" style={{ fontSize: 12, fontWeight: 600 }}>{item.step}</span>
                  </div>
                  <h3 style={{ fontSize: 22 }}>{item.title}</h3>
                  <p className="muted" style={{ fontSize: 14.5 }}>{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Campus Discovery Preview */}
      <section id="campuses" className="landing-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 28 }}>
          <div>
            <span className="eyebrow" style={{ color: 'var(--olive-deep)' }}>Campus discovery</span>
            <h2 style={{ fontSize: 'clamp(28px, 3.6vw, 42px)', marginTop: 6 }}>Explore colleges across the city</h2>
          </div>
          <Link to={user ? homePath : '/auth?mode=signup'} className="btn btn-secondary">
            Explore all campuses <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid-3">
          {CAMPUS_DIRECTORY.slice(0, 3).map((campus) => (
            <div key={campus.id} className="photo-card">
              <div className="photo-frame" style={{ height: 210 }}>
                <img src={campus.image} alt={campus.name} />
                <div className="photo-overlay-top">
                  <span className="badge badge-glass">{campus.area}</span>
                  <span className="badge badge-espresso">{campus.short}</span>
                </div>
              </div>
              <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 style={{ fontSize: 21 }}>{campus.name}</h3>
                <p className="muted" style={{ fontSize: 13.5 }}>{campus.vibe}</p>
                <div className="chip-group" style={{ marginTop: 4 }}>
                  {campus.clubs.slice(0, 2).map((c) => (
                    <span key={c} className="badge badge-neutral" style={{ fontSize: 11.5 }}>{c}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Communities Preview */}
      <section id="communities" className="landing-section">
        <div className="grid-asym-rev" style={{ alignItems: 'center', gap: 32 }}>
          <div className="photo-card" style={{ borderRadius: 28 }}>
            <div className="photo-frame" style={{ height: 390 }}>
              <img src={EDITORIAL_IMAGES.eventGathering} alt="Evening student community gathering" />
              <div className="photo-overlay-bottom">
                <span className="badge badge-glass" style={{ marginBottom: 8 }}>
                  Interest-based circles
                </span>
                <div className="font-display" style={{ fontSize: 28, color: '#fff' }}>
                  Find your people before you even step inside the cafe.
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <span className="eyebrow" style={{ color: 'var(--pink-deep)' }}>Communities</span>
            <h2 style={{ fontSize: 'clamp(28px, 3.4vw, 40px)' }}>Small, warm groups built around shared curiosity</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
              {COMMUNITY_CIRCLES.slice(0, 3).map((circle) => (
                <div key={circle.id} className="card card-hover" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ fontSize: 19 }}>{circle.name}</h3>
                      <span className="badge badge-neutral" style={{ fontSize: 11 }}>{circle.category}</span>
                    </div>
                    <p className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>{circle.cadence}</p>
                  </div>
                  <div className="avatar-stack">
                    {circle.membersPreview.slice(0, 3).map((m) => (
                      <Avatar key={m} name={m} size={30} style={{ border: '2px solid #fff' }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Public Cafe Events */}
      {events.length > 0 && (
        <section id="events" className="landing-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 26 }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--cyan-deep)' }}>This week in Pune</span>
              <h2 style={{ fontSize: 'clamp(28px, 3.4vw, 40px)', marginTop: 6 }}>Upcoming student gatherings</h2>
            </div>
            <Link to="/auth?mode=signup" className="btn btn-primary">
              Sign in to RSVP <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-2">
            {events.map((ev, idx) => {
              const imgPool = [
                EDITORIAL_IMAGES.heroCafe,
                EDITORIAL_IMAGES.eventGathering,
                EDITORIAL_IMAGES.campusCourtyard,
                EDITORIAL_IMAGES.communityStudy,
              ];
              return (
                <div key={ev.id} className="photo-card">
                  <div className="photo-frame" style={{ height: 190 }}>
                    <img src={imgPool[idx % imgPool.length]} alt={ev.title} />
                    <div className="photo-overlay-top">
                      <span className="badge badge-glass">₹{ev.budget_band}</span>
                      <span className="badge badge-espresso">{ev.rsvp_count}/{ev.capacity} seats</span>
                    </div>
                  </div>
                  <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <h3 style={{ fontSize: 22 }}>{ev.title}</h3>
                    <p className="muted" style={{ fontSize: 14 }}>{ev.description}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13, color: 'var(--text-primary)', paddingTop: 4 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={14} color="var(--coral-deep)" /> {ev.cafe_name}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={14} color="var(--cyan-deep)" /> {formatEventDate(ev.event_date)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Closing CTA Banner */}
      <section className="landing-section" style={{ paddingBottom: 64 }}>
        <div
          className="card-coral"
          style={{
            borderRadius: 32,
            padding: 'clamp(32px, 5vw, 56px)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 24,
          }}
        >
          <div style={{ maxWidth: 560 }}>
            <span className="eyebrow">Join the next circle</span>
            <h2 style={{ fontSize: 'clamp(28px, 3.8vw, 44px)', marginTop: 8 }}>
              Ready to meet your favorite people from across the city?
            </h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Link to={user ? homePath : '/auth?mode=signup'} className="btn btn-primary btn-lg">
              Create your profile <ArrowRight size={17} />
            </Link>
            <Link to="/partner" className="btn btn-secondary btn-lg">
              Host as a cafe partner
            </Link>
          </div>
        </div>
      </section>

      <footer
        style={{
          borderTop: '1px solid var(--border-color)',
          padding: '28px clamp(20px, 4vw, 44px)',
          maxWidth: 1280,
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
          color: 'var(--text-secondary)',
          fontSize: 13,
        }}
      >
        <span>© {new Date().getFullYear()} Campus Connect · Cross-college social discovery.</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
          <Link to="/partner">Partners</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/safety">Safety</Link>
        </div>
      </footer>
    </div>
  );
}
