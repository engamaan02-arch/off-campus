import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, ClipboardList, MapPin, Plus, QrCode, ShieldAlert, Store, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { BUDGET_OPTIONS, CAFE_VIBE_OPTIONS, formatEventDate, labelFor } from '../lib/constants';
import AppShell from '../components/AppShell';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

const EMPTY_EVENT = {
  title: '',
  description: '',
  cafe_name: '',
  cafe_address: '',
  city_area: 'Pune',
  event_date: '',
  duration_minutes: 90,
  capacity: 20,
  budget_band: '300-500',
  vibe_tag: 'quiet_corner',
};

// Format a Date or ISO timestamp for <input type="datetime-local"> in local timezone
function toDatetimeLocalValue(input) {
  if (!input) return '';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventManagerDashboard() {
  const { user, cafeApplication } = useAuth();
  const navigate = useNavigate();
  const isApprovedOrganizer = user?.role === 'event_manager' || user?.role === 'admin';

  const [tab, setTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [roster, setRoster] = useState([]);
  const [checkinCode, setCheckinCode] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EVENT);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = (msg, tone = 'sage') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 3500);
  };

  const loadEvents = useCallback(async () => {
    if (!isApprovedOrganizer) return;
    try {
      const res = await api.events();
      const list = res.events || [];
      setEvents(list);
      setSelectedEventId((prev) => (prev && list.some((e) => e.id === prev) ? prev : list[0]?.id || ''));
    } catch (err) {
      notify(err.message, 'clay');
    }
  }, [isApprovedOrganizer]);

  const loadRoster = useCallback(async (eid) => {
    if (!eid || !isApprovedOrganizer) return;
    try {
      const res = await api.eventRoster(eid);
      setRoster(res.roster || []);
    } catch (err) {
      notify(err.message, 'clay');
    }
  }, [isApprovedOrganizer]);

  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => { if (tab === 'roster' && selectedEventId) loadRoster(selectedEventId); }, [tab, selectedEventId, loadRoster]);

  if (!isApprovedOrganizer) {
    const status = cafeApplication?.status;
    return (
      <AppShell
        navItems={[{ key: 'status', label: 'Application Status', icon: Store }]}
        activeKey="status"
        subtitle="Cafe Partner Studio"
      >
        <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <span className="eyebrow">Approval-gated access</span>
            <h1 style={{ fontSize: 32, marginTop: 4 }}>Organizer / Cafe Partner Studio</h1>
          </div>

          <div className={`alert ${status === 'rejected' ? 'alert-clay' : 'alert-ochre'}`}>
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>
                {status === 'pending'
                  ? 'Pending Admin Approval'
                  : status === 'rejected'
                    ? 'Application Needs Updates'
                    : 'Cafe Partner Approval Required'}
              </strong>
              <div style={{ fontSize: 13.5, marginTop: 3 }}>
                Unapproved cafes cannot publish live events or view student rosters. Once an OffCampus admin approves your
                application, your account is automatically upgraded to Organizer access.
              </div>
            </div>
          </div>

          {cafeApplication ? (
            <div className="card-latte" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h3 style={{ fontSize: 22 }}>{cafeApplication.cafe_name}</h3>
                <StatusBadge status={cafeApplication.status} />
              </div>
              <p className="muted" style={{ fontSize: 14 }}>
                {cafeApplication.area_address}, {cafeApplication.city} · {cafeApplication.contact_email}
              </p>
              {cafeApplication.review_notes && (
                <div className="card-soft" style={{ fontSize: 13.5 }}>
                  <strong>Admin note:</strong> {cafeApplication.review_notes}
                </div>
              )}
              <div style={{ display: 'flex', gap: 10 }}>
                {status === 'rejected' && (
                  <button className="btn btn-primary btn-sm" onClick={() => navigate('/partner')}>
                    Resubmit application
                  </button>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/student')}>
                  Back to Student view
                </button>
              </div>
            </div>
          ) : (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
              <h3 style={{ fontSize: 21 }}>Want to host OffCampus tables at your cafe?</h3>
              <p className="muted" style={{ fontSize: 14 }}>
                Submit your Pune cafe details to apply as an official OffCampus Organizer partner.
              </p>
              <button className="btn btn-primary" onClick={() => navigate('/partner')}>
                Apply as Cafe Organizer
              </button>
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  const openCreate = () => {
    setEditingId(null);
    const defaultDt = new Date(Date.now() + 3 * 86400_000);
    defaultDt.setMinutes(0, 0, 0);
    setForm({ ...EMPTY_EVENT, event_date: toDatetimeLocalValue(defaultDt) });
    setModalOpen(true);
  };

  const openEdit = (ev) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      description: ev.description || '',
      cafe_name: ev.cafe_name,
      cafe_address: ev.cafe_address || '',
      city_area: ev.city_area || 'Pune',
      event_date: toDatetimeLocalValue(ev.event_date),
      duration_minutes: ev.duration_minutes || 90,
      capacity: ev.capacity || 20,
      budget_band: ev.budget_band || '300-500',
      vibe_tag: ev.vibe_tag || 'quiet_corner',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        event_date: new Date(form.event_date).toISOString(),
        capacity: Number(form.capacity) || 20,
        duration_minutes: Number(form.duration_minutes) || 90,
      };
      if (editingId) {
        await api.updateEvent(editingId, payload);
        notify('Event slot updated.', 'sage');
      } else {
        await api.createEvent(payload);
        notify('New cafe meetup slot published!', 'sage');
      }
      setModalOpen(false);
      await loadEvents();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const toggleEventStatus = async (ev, nextStatus) => {
    try {
      await api.updateEvent(ev.id, { status: nextStatus });
      notify(`Event marked ${nextStatus}.`, 'sage');
      await loadEvents();
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const handleCheckin = async (reg) => {
    try {
      await api.toggleCheckin(reg.id, !reg.checked_in);
      await Promise.all([loadRoster(selectedEventId), loadEvents()]);
      notify(!reg.checked_in ? `${reg.full_name} checked in.` : 'Check-in removed.', 'sage');
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const handleCodeCheckin = async (e) => {
    e.preventDefault();
    if (!selectedEventId || !checkinCode.trim()) return;
    setBusy(true);
    try {
      const res = await api.checkinByCode(selectedEventId, checkinCode.trim());
      setCheckinCode('');
      await Promise.all([loadRoster(selectedEventId), loadEvents()]);
      notify(`Checked in ${res.registration?.full_name || 'student'} via code!`, 'sage');
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const totalSeats = events.reduce((s, e) => s + (e.rsvp_count || 0), 0);
  const totalCheckedIn = events.reduce((s, e) => s + (e.checked_in_count || 0), 0);
  const selectedEvent = events.find((e) => e.id === selectedEventId) || null;

  const navItems = [
    { key: 'events', label: 'Events & Slots', icon: Calendar },
    { key: 'roster', label: 'Attendee Rosters', icon: ClipboardList },
  ];

  return (
    <AppShell navItems={navItems} activeKey={tab} onSelect={setTab} subtitle="Organizer Studio">
      {toast && (
        <div className={`alert alert-${toast.tone}`} style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 120, boxShadow: 'var(--shadow-md)' }}>
          <span>{toast.msg}</span>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div>
          <span className="eyebrow">Host operations</span>
          <h1 style={{ fontSize: 32, marginTop: 4 }}>
            {tab === 'events' ? 'Cafe Meetup Slots' : 'Attendee Rosters & Check-In'}
          </h1>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> New cafe slot
        </button>
      </div>

      <div className="grid-3" style={{ marginBottom: 22 }}>
        <div className="card-latte">
          <div className="eyebrow">Total Slots</div>
          <div className="font-display" style={{ fontSize: 32, marginTop: 4 }}>{events.length}</div>
          <div className="muted" style={{ fontSize: 13 }}>{events.filter((e) => e.status === 'open').length} currently open</div>
        </div>
        <div className="card">
          <div className="eyebrow">Confirmed RSVPs</div>
          <div className="font-display" style={{ fontSize: 32, marginTop: 4 }}>{totalSeats}</div>
          <div className="muted" style={{ fontSize: 13 }}>Across verified Pune students</div>
        </div>
        <div className="card">
          <div className="eyebrow">Checked In</div>
          <div className="font-display" style={{ fontSize: 32, marginTop: 4, color: 'var(--sage)' }}>{totalCheckedIn}</div>
          <div className="muted" style={{ fontSize: 13 }}>Live cafe arrival tracking</div>
        </div>
      </div>

      {tab === 'events' && (
        <div className="grid-2">
          {events.map((ev) => (
            <div key={ev.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <StatusBadge status={ev.status} />
                <span className="badge badge-neutral">
                  <Users size={12} /> {ev.rsvp_count}/{ev.capacity} · {ev.checked_in_count} in
                </span>
              </div>
              <h3 style={{ fontSize: 21 }}>{ev.title}</h3>
              <p className="muted" style={{ fontSize: 13.5 }}>{ev.description}</p>
              <div style={{ fontSize: 13, color: 'var(--cocoa)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={14} color="var(--terracotta)" /> {ev.cafe_name} · ₹{ev.budget_band} ({labelFor(CAFE_VIBE_OPTIONS, ev.vibe_tag)})
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Calendar size={14} color="var(--sage)" /> {formatEventDate(ev.event_date)}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
                <button className="btn btn-primary btn-sm" onClick={() => { setSelectedEventId(ev.id); setTab('roster'); }}>
                  View roster
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(ev)}>Edit</button>
                {ev.status === 'open' ? (
                  <button className="btn btn-ghost btn-sm" onClick={() => toggleEventStatus(ev, 'closed')}>Close slot</button>
                ) : (
                  <button className="btn btn-ghost btn-sm" onClick={() => toggleEventStatus(ev, 'open')}>Re-open</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'roster' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="field" style={{ maxWidth: 440 }}>
            <label>Select cafe slot</label>
            <select className="select" value={selectedEventId} onChange={(e) => setSelectedEventId(e.target.value)}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.rsvp_count}/{ev.capacity})
                </option>
              ))}
            </select>
          </div>

          {selectedEvent && (
            <div className="card-latte" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <strong>{selectedEvent.cafe_name}</strong> · {formatEventDate(selectedEvent.event_date)}
                <div style={{ marginTop: 4 }}>
                  <span className="badge badge-sage">
                    {roster.filter((r) => r.checked_in).length} / {roster.filter((r) => r.rsvp_status !== 'cancelled').length} checked in
                  </span>
                </div>
              </div>
              <form onSubmit={handleCodeCheckin} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <QrCode size={16} color="var(--slate)" style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
                  <input
                    className="input mono"
                    style={{ paddingLeft: 32, width: 190, textTransform: 'uppercase' }}
                    placeholder="OC-XXXX"
                    value={checkinCode}
                    onChange={(e) => setCheckinCode(e.target.value)}
                  />
                </div>
                <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !checkinCode.trim()}>
                  Verify code
                </button>
              </form>
            </div>
          )}

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>College</th>
                  <th>Code</th>
                  <th>Drink</th>
                  <th>RSVP</th>
                  <th>Check-in</th>
                </tr>
              </thead>
              <tbody>
                {roster.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--slate)', padding: 28 }}>
                      No RSVPs for this cafe slot yet.
                    </td>
                  </tr>
                ) : (
                  roster.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{r.full_name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{r.email}</div>
                      </td>
                      <td>{r.college_name || '—'}</td>
                      <td><span className="mono badge badge-neutral">{r.checkin_code || '—'}</span></td>
                      <td style={{ textTransform: 'capitalize' }}>{(r.drink_preference || 'coffee').replace('_', ' ')}</td>
                      <td><StatusBadge status={r.rsvp_status} /></td>
                      <td>
                        <button
                          className={`btn btn-sm ${r.checked_in ? 'btn-sage' : 'btn-secondary'}`}
                          onClick={() => handleCheckin(r)}
                        >
                          <CheckCircle2 size={14} /> {r.checked_in ? 'Checked in' : 'Mark arrived'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit cafe slot' : 'Create cafe meetup slot'}
        subtitle="Verified students can immediately RSVP once published."
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Event title *</label>
            <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Sunday Morning Filter Coffee & Books" />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What makes this table special?" />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Cafe name *</label>
              <input className="input" required value={form.cafe_name} onChange={(e) => setForm({ ...form, cafe_name: e.target.value })} placeholder="Blue Tokai Roasters" />
            </div>
            <div className="field">
              <label>Area / address</label>
              <input className="input" value={form.cafe_address} onChange={(e) => setForm({ ...form, cafe_address: e.target.value })} placeholder="Lane 6, Koregaon Park" />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Date &amp; time *</label>
              <input className="input" type="datetime-local" required value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
            </div>
            <div className="field">
              <label>Capacity</label>
              <input className="input" type="number" min="4" max="80" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Budget band</label>
              <select className="select" value={form.budget_band} onChange={(e) => setForm({ ...form, budget_band: e.target.value })}>
                {BUDGET_OPTIONS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Atmosphere</label>
              <select className="select" value={form.vibe_tag} onChange={(e) => setForm({ ...form, vibe_tag: e.target.value })}>
                {CAFE_VIBE_OPTIONS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Save changes' : 'Publish slot'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
