import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Coffee, MapPin, ShieldCheck, Store } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

export default function PartnerApplyPage() {
  const { user, cafeApplication, setCafeApplication } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    cafe_name: cafeApplication?.cafe_name || '',
    area_address: cafeApplication?.area_address || '',
    city: cafeApplication?.city || 'Pune',
    contact_name: cafeApplication?.contact_name || user?.full_name || '',
    contact_email: cafeApplication?.contact_email || user?.email || '',
    contact_phone: cafeApplication?.contact_phone || '',
    notes: '',
  });
  const [submitted, setSubmitted] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.submitCafeApplication(form);
      setSubmitted(res.application);
      if (user) setCafeApplication(res.application);
    } catch (err) {
      setError(err.message || 'Could not submit application.');
    } finally {
      setBusy(false);
    }
  };

  const activeApp = submitted || cafeApplication;

  return (
    <div style={{ minHeight: '100vh', padding: '24px clamp(18px, 4vw, 48px) 64px' }}>
      <div style={{ maxWidth: 1480, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <Link to="/" className="brand-mark" style={{ padding: 0 }}>
            <div className="brand-logo"><span className="brand-logo-dots" /></div>
            <span className="brand-name">Campus Connect</span>
          </Link>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link to="/" className="btn btn-ghost btn-sm">
              <ArrowLeft size={14} /> Home
            </Link>
            {user ? (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => navigate(user.role === 'admin' ? '/admin' : user.role === 'event_manager' ? '/organizer' : '/student')}
              >
                Dashboard
              </button>
            ) : (
              <Link to="/auth" className="btn btn-secondary btn-sm">Sign in</Link>
            )}
          </div>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 28, alignItems: 'start' }}>
          {/* Editorial pitch */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Store size={14} /> Partner With Us
            </span>
            <h1 style={{ fontSize: 'clamp(32px, 4vw, 46px)', lineHeight: 1.08 }}>
              Turn your quiet corner into Pune&apos;s favorite student table.
            </h1>
            <p className="muted" style={{ fontSize: 15.5, lineHeight: 1.65 }}>
              OffCampus brings verified, small-batch groups of 4–6 college students during off-peak mornings and
              evenings. Organizer access is approval-gated so every host cafe stays curated and safe.
            </p>

            <div className="card-latte" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--espresso)' }}>
                <Coffee size={17} color="var(--terracotta)" />
                <span><strong>Predictable footfall:</strong> Pre-RSVPed student cohorts of 4–6.</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--espresso)' }}>
                <ShieldCheck size={17} color="var(--sage)" />
                <span><strong>Approval-gated studio:</strong> Publish slots &amp; verify arrivals by QR/code.</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--espresso)' }}>
                <MapPin size={17} color="var(--cocoa)" />
                <span><strong>Pune neighborhoods:</strong> KP, FC Road, Baner, Kalyani Nagar, Deccan &amp; Kothrud.</span>
              </div>
            </div>
          </div>

          {/* Application form / status */}
          <div className="card" style={{ padding: 28, boxShadow: 'var(--shadow-sm)' }}>
            {activeApp && (submitted || activeApp.status !== 'rejected') ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="eyebrow">Cafe Application</span>
                  <StatusBadge status={activeApp.status} />
                </div>
                <h2 style={{ fontSize: 26 }}>{activeApp.cafe_name}</h2>
                <p className="muted" style={{ fontSize: 14 }}>
                  {activeApp.area_address}, {activeApp.city} · {activeApp.contact_email}
                </p>
                <div className={`alert ${activeApp.status === 'approved' ? 'alert-sage' : 'alert-ochre'}`}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>
                    {activeApp.status === 'approved'
                      ? 'Your cafe is approved! Head to the Organizer Studio to publish live meetup slots.'
                      : 'We received your application. Our admin team reviews Pune cafe partners within 24–48 hours. You cannot publish live events or view rosters until approved.'}
                  </span>
                </div>
                {activeApp.status === 'approved' ? (
                  <button className="btn btn-primary" onClick={() => navigate('/organizer')}>
                    Open Organizer Studio
                  </button>
                ) : (
                  <button className="btn btn-secondary" onClick={() => navigate(user ? '/organizer' : '/')}>
                    {user ? 'View status in Organizer Studio' : 'Back to home'}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <h2 style={{ fontSize: 24 }}>Apply as Cafe Organizer</h2>
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>
                    Already verified students can sign up normally on <Link to="/auth" style={{ color: 'var(--terracotta)', fontWeight: 600 }}>Sign in</Link>.
                  </p>
                </div>

                {activeApp?.status === 'rejected' && (
                  <div className="alert alert-clay">
                    <span><strong>Previous note:</strong> {activeApp.review_notes || 'Please share more seating/timing details.'}</span>
                  </div>
                )}

                {error && <div className="alert alert-clay"><span>{error}</span></div>}

                <div className="field">
                  <label>Cafe name *</label>
                  <input className="input" required value={form.cafe_name} onChange={(e) => setForm({ ...form, cafe_name: e.target.value })} placeholder="Pagdandi Books Chai Cafe" />
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>Pune area / address *</label>
                    <input className="input" required value={form.area_address} onChange={(e) => setForm({ ...form, area_address: e.target.value })} placeholder="Regent Plaza, Baner" />
                  </div>
                  <div className="field">
                    <label>City</label>
                    <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>Contact name *</label>
                    <input className="input" required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} placeholder="Riya Patwardhan" />
                  </div>
                  <div className="field">
                    <label>Contact email *</label>
                    <input className="input" type="email" required value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} placeholder="riya@cafe.in" />
                  </div>
                </div>

                <div className="field">
                  <label>Phone / WhatsApp (optional)</label>
                  <input className="input" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="+91 98230 00000" />
                </div>

                <div className="field">
                  <label>Seating &amp; collaboration notes</label>
                  <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Max table size, quiet hours, student menu perks, Wi-Fi availability…" />
                </div>

                <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
                  {busy ? 'Submitting…' : 'Submit cafe application'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
