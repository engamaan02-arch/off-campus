import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Coffee,
  Flag,
  LayoutGrid,
  LogOut,
  MapPin,
  MessageCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  UserCircle2,
  Users,
  Ban,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  BUDGET_OPTIONS,
  CAFE_VIBE_OPTIONS,
  CONVERSATION_STYLES,
  DRINK_OPTIONS,
  ENERGY_TIMINGS,
  ICEBREAKER_PROMPTS,
  INTEREST_OPTIONS,
  formatEventDate,
  formatTimeShort,
  labelFor,
} from '../lib/constants';
import AppShell from '../components/AppShell';
import Avatar from '../components/Avatar';
import IdPreview from '../components/IdPreview';
import Modal from '../components/Modal';
import QrPass from '../components/QrPass';
import StatusBadge from '../components/StatusBadge';

export default function StudentDashboard() {
  const { user, setUser, latestVerification, refreshMe } = useAuth();
  const [tab, setTab] = useState('overview');
  const [events, setEvents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // Report / Block modal
  const [reportModal, setReportModal] = useState({ open: false, member: null, action_type: 'report' });
  const [reportCategory, setReportCategory] = useState('harassment');
  const [reportReason, setReportReason] = useState('');

  // Profile quick edit state
  const [profileForm, setProfileForm] = useState(null);
  const chatEndRef = useRef(null);

  const isVerified = user?.verification_status === 'approved';

  const notify = (msg, tone = 'sage') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      const [evRes, grRes] = await Promise.all([api.events(), api.groups()]);
      setEvents(evRes.events || []);
      const grList = grRes.groups || [];
      setGroups(grList);
      setSelectedGroupId((prev) => {
        if (prev && grList.some((g) => g.id === prev)) return prev;
        return grList[0]?.id || '';
      });
    } catch (err) {
      notify(err.message || 'Could not load dashboard data.', 'clay');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        display_name: user.display_name || '',
        college_name: user.college_name || '',
        branch_degree: user.branch_degree || '',
        city_area: user.city_area || 'Pune',
        bio: user.bio || '',
        drink_preference: user.drink_preference || 'coffee',
        budget_band: user.budget_band || '300-500',
        cafe_vibe: user.cafe_vibe || 'quiet_corner',
        conversation_style: user.conversation_style || 'deep_talks',
        energy_timing: user.energy_timing || 'evening_chai',
        preferred_group_size: user.preferred_group_size || 4,
        cross_college_diversity: user.cross_college_diversity !== false,
        interests: user.interests || [],
      });
    }
  }, [user]);

  const loadMessages = useCallback(async (gid) => {
    if (!gid) {
      setMessages([]);
      return;
    }
    try {
      const res = await api.groupMessages(gid);
      setMessages(res.messages || []);
    } catch {
      // ignore polling transient errors
    }
  }, []);

  // Poll chat every 4s + optional Supabase Realtime subscription
  useEffect(() => {
    if (!selectedGroupId) return;
    loadMessages(selectedGroupId);
    const interval = setInterval(() => loadMessages(selectedGroupId), 4000);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel(`group-chat-${selectedGroupId}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'group_messages', filter: `group_id=eq.${selectedGroupId}` },
          () => loadMessages(selectedGroupId)
        )
        .subscribe();
    }

    return () => {
      clearInterval(interval);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [selectedGroupId, loadMessages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, tab]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;

  const handleRsvp = async (ev) => {
    if (!isVerified) {
      notify('Upload and verify your college ID before RSVPing to events.', 'ochre');
      setTab('profile');
      return;
    }
    setBusy(true);
    try {
      const action = ev.my_rsvp === 'confirmed' || ev.my_rsvp === 'waitlisted' ? 'cancel' : 'confirm';
      await api.rsvpEvent(ev.id, action);
      await loadData();
      notify(action === 'cancel' ? 'RSVP cancelled.' : 'Seat reserved! See you at the cafe.', 'sage');
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e, customBody = null, type = 'text') => {
    if (e) e.preventDefault();
    const text = (customBody ?? draft).trim();
    if (!text || !selectedGroup) return;
    try {
      await api.postMessage(selectedGroup.id, text, type);
      if (!customBody) setDraft('');
      await loadMessages(selectedGroup.id);
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const handlePoll = async (choice) => {
    if (!selectedGroup) return;
    try {
      await api.votePoll(selectedGroup.id, choice);
      await loadData();
      notify('Attendance poll updated.', 'sage');
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const handleLeaveGroup = async () => {
    if (!selectedGroup) return;
    if (!window.confirm(`Leave "${selectedGroup.name}"? You can be matched into a new cohort later.`)) return;
    try {
      await api.leaveGroup(selectedGroup.id);
      notify(`You left ${selectedGroup.name}.`, 'ochre');
      setSelectedGroupId('');
      await loadData();
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const submitReport = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    try {
      await api.report({
        reported_user_id: reportModal.member?.user_id || null,
        group_id: selectedGroup?.id || null,
        category: reportModal.action_type === 'block' ? 'safety' : reportCategory,
        reason: reportReason.trim(),
        action_type: reportModal.action_type,
      });
      setReportModal({ open: false, member: null, action_type: 'report' });
      setReportReason('');
      notify(
        reportModal.action_type === 'block'
          ? 'Member blocked from future matches and logged for safety review.'
          : 'Report submitted privately to OffCampus admins.',
        'sage'
      );
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const handleUploadId = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('college_name', user?.college_name || '');
    setBusy(true);
    try {
      const res = await api.uploadCollegeId(fd);
      setUser(res.user);
      await refreshMe();
      notify('College ID uploaded securely! Status is now Pending Review.', 'sage');
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.updateProfile(profileForm);
      setUser(res.user);
      notify('Profile preferences saved.', 'sage');
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const toggleInterest = (tag) => {
    setProfileForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(tag)
        ? prev.interests.filter((t) => t !== tag)
        : [...prev.interests, tag],
    }));
  };

  const navItems = [
    { key: 'overview', label: 'Overview', icon: LayoutGrid },
    { key: 'groups', label: 'Match Groups', icon: Users, badge: groups.length },
    { key: 'events', label: 'Cafe Events', icon: Calendar },
    { key: 'profile', label: 'Profile & ID', icon: UserCircle2 },
  ];

  const verificationBanner = !isVerified && (
    <div
      className={`alert ${user?.verification_status === 'rejected' ? 'alert-clay' : 'alert-ochre'}`}
      style={{ marginBottom: 20, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flex: 1, minWidth: 220 }}>
        <ShieldAlert size={19} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>
            {user?.verification_status === 'pending'
              ? 'Your college ID is awaiting review'
              : user?.verification_status === 'rejected'
                ? 'College ID needs re-upload'
                : 'Verify your college ID to unlock matching & RSVPs'}
          </strong>
          <div style={{ fontSize: 13.5, marginTop: 2 }}>
            {user?.verification_status === 'pending'
              ? 'You can browse events and edit your profile anytime while our team checks your ID.'
              : user?.verification_status === 'rejected'
                ? user?.verification_rejection_reason || 'Please upload a clearer photo of your valid student ID.'
                : 'Upload once to our private storage vault. Group matching and event RSVPs unlock immediately after approval.'}
          </div>
        </div>
      </div>
      {user?.verification_status !== 'pending' && (
        <button className="btn btn-primary btn-sm" onClick={() => setTab('profile')}>
          Upload ID
        </button>
      )}
    </div>
  );

  return (
    <AppShell navItems={navItems} activeKey={tab} onSelect={setTab}>
      {toast && (
        <div
          className={`alert alert-${toast.tone}`}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 120,
            boxShadow: 'var(--shadow-md)',
            maxWidth: 380,
          }}
        >
          <span>{toast.msg}</span>
        </div>
      )}

      {verificationBanner}

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="eyebrow">Welcome back</span>
              <h1 style={{ fontSize: 'clamp(28px, 3.4vw, 38px)', marginTop: 4 }}>
                Good to see you, {user?.display_name || user?.full_name || 'friend'}.
              </h1>
              <p className="muted" style={{ marginTop: 4 }}>
                {user?.college_name || 'Set your college'} · {user?.city_area || 'Pune'}
              </p>
            </div>
            <StatusBadge status={user?.verification_status || 'unverified'} />
          </div>

          <div className="grid-3">
            <div className="card-latte" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Active Tables</span>
                <Users size={17} color="var(--espresso)" />
              </div>
              <div className="font-display" style={{ fontSize: 34 }}>{groups.length}</div>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {groups.length > 0
                  ? `Next meetup: ${groups[0].meetup_slot}`
                  : 'New cross-college cohorts drop every week.'}
              </p>
              <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start', marginTop: 4 }} onClick={() => setTab('groups')}>
                Open group chat
              </button>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Your Cafe RSVPs</span>
                <Calendar size={17} color="var(--sage)" />
              </div>
              <div className="font-display" style={{ fontSize: 34 }}>
                {events.filter((e) => e.my_rsvp === 'confirmed').length}
              </div>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {events.length} open cafe slots across Pune this week.
              </p>
              <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', marginTop: 4 }} onClick={() => setTab('events')}>
                Browse events
              </button>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Cafe Rhythm</span>
                <Coffee size={17} color="var(--terracotta)" />
              </div>
              <div style={{ fontWeight: 700, fontSize: 18, marginTop: 4 }}>
                {labelFor(DRINK_OPTIONS, user?.drink_preference)} · ₹{user?.budget_band || '300-500'}
              </div>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {labelFor(CAFE_VIBE_OPTIONS, user?.cafe_vibe)} · {labelFor(ENERGY_TIMINGS, user?.energy_timing)}
              </p>
              <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', marginTop: 4 }} onClick={() => setTab('profile')}>
                Edit preferences
              </button>
            </div>
          </div>

          {groups.length > 0 && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <span className="mono badge badge-espresso">{groups[0].cohort_code}</span>
                  <h3 style={{ fontSize: 24, marginTop: 8 }}>{groups[0].name}</h3>
                  <p className="muted" style={{ fontSize: 13.5 }}>{groups[0].cafe_suggestion} · {groups[0].meetup_slot}</p>
                </div>
                <span className="badge badge-sage">{groups[0].compatibility_score}% vibe match</span>
              </div>
              <div className="card-soft" style={{ fontSize: 13.5, color: 'var(--cocoa)' }}>
                <strong style={{ color: 'var(--terracotta)' }}>Why you matched:</strong> {groups[0].my_reason || groups[0].match_reason}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {groups[0].members.map((m) => (
                  <div key={m.user_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px 6px 6px', borderRadius: 999, background: 'var(--bg-latte-soft)', border: '1px solid var(--border)' }}>
                    <Avatar name={m.display_name} size={28} />
                    <div style={{ fontSize: 12.5 }}>
                      <strong>{m.display_name}</strong>
                      <span className="muted"> · {m.college_name.split(' ')[0]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MATCH GROUPS & ONLINE CHAT */}
      {tab === 'groups' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <span className="eyebrow">Cross-college cohorts</span>
            <h1 style={{ fontSize: 32, marginTop: 4 }}>My Match Groups</h1>
            <p className="muted">Chat with your cohort, vote in the meetup poll, and keep the table safe.</p>
          </div>

          {groups.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48 }}>
              <Users size={34} color="var(--slate-light)" style={{ marginBottom: 10 }} />
              <h3 style={{ fontSize: 22 }}>No active match group yet</h3>
              <p className="muted" style={{ maxWidth: 420, margin: '8px auto 0' }}>
                {isVerified
                  ? 'You are verified and ready! Admins run fresh cross-college cafe cohorts every week.'
                  : 'Complete your college ID verification so you can be included in the next cohort run.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 310px) 1fr', gap: 18, alignItems: 'start' }} className="groups-grid">
              {/* Group selector rail */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {groups.map((g) => {
                  const active = g.id === selectedGroupId;
                  return (
                    <button
                      key={g.id}
                      onClick={() => setSelectedGroupId(g.id)}
                      className="card"
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: 16,
                        borderColor: active ? 'var(--espresso)' : 'var(--border)',
                        background: active ? 'var(--bg-latte)' : 'var(--bg-surface)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--terracotta)', fontWeight: 600 }}>{g.cohort_code}</span>
                        <span className="badge badge-sage" style={{ fontSize: 11 }}>{g.compatibility_score}%</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 15.5, color: 'var(--espresso)', marginTop: 6 }}>{g.name}</div>
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>{g.meetup_slot}</div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                        {g.member_count} students · {g.colleges.length} colleges
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Group Detail + Chat */}
              {selectedGroup && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="mono badge badge-espresso">{selectedGroup.cohort_code}</span>
                          <span className="badge badge-sage">{selectedGroup.compatibility_score}% compatibility</span>
                        </div>
                        <h2 style={{ fontSize: 26, marginTop: 8 }}>{selectedGroup.name}</h2>
                        <div className="muted" style={{ fontSize: 13.5, display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 4 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <MapPin size={14} color="var(--terracotta)" /> {selectedGroup.cafe_suggestion}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Calendar size={14} color="var(--sage)" /> {selectedGroup.meetup_slot}
                          </span>
                        </div>
                      </div>
                      <button className="btn btn-danger btn-sm" onClick={handleLeaveGroup}>
                        <LogOut size={14} /> Leave
                      </button>
                    </div>

                    <div className="card-soft" style={{ fontSize: 13.5, color: 'var(--cocoa)' }}>
                      <span className="eyebrow" style={{ fontSize: 10, display: 'block', marginBottom: 3 }}>Why you matched</span>
                      {selectedGroup.match_reason}
                    </div>

                    {/* Attendance Poll */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--cocoa)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                        Meetup Poll
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {[
                          { key: 'going', label: 'Going', count: selectedGroup.poll_counts?.going || 0 },
                          { key: 'maybe', label: 'Maybe', count: selectedGroup.poll_counts?.maybe || 0 },
                          { key: 'cant_make_it', label: "Can't make it", count: selectedGroup.poll_counts?.cant_make_it || 0 },
                        ].map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            className={`btn btn-sm ${selectedGroup.my_poll === opt.key ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => handlePoll(opt.key)}
                            disabled={!isVerified}
                          >
                            <span>{opt.label}</span>
                            <span className="mono" style={{ opacity: 0.78 }}>({opt.count})</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Members with Report / Block */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--cocoa)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                        Around the Table
                      </div>
                      <div className="grid-2" style={{ gap: 10 }}>
                        {selectedGroup.members.map((m) => (
                          <div key={m.user_id} className="card-soft" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Avatar name={m.display_name} size={36} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span>{m.display_name}</span>
                                {m.user_id === user?.id && <span className="badge badge-neutral" style={{ fontSize: 10, padding: '2px 6px' }}>You</span>}
                              </div>
                              <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {m.college_name}
                              </div>
                              <div style={{ marginTop: 4 }}>
                                <StatusBadge status={m.poll_response} />
                              </div>
                            </div>
                            {m.user_id !== user?.id && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: '4px 6px' }}
                                  title="Report member"
                                  onClick={() => setReportModal({ open: true, member: m, action_type: 'report' })}
                                >
                                  <Flag size={14} color="var(--clay)" />
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: '4px 6px' }}
                                  title="Block member"
                                  onClick={() => setReportModal({ open: true, member: m, action_type: 'block' })}
                                >
                                  <Ban size={14} color="var(--slate)" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Online Group Chat */}
                  <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <MessageCircle size={18} color="var(--terracotta)" />
                        <h3 style={{ fontSize: 19 }}>Group Chat</h3>
                        <span className="mono muted" style={{ fontSize: 11 }}>
                          {isSupabaseConfigured ? 'LIVE REALTIME' : 'AUTO-SYNC 4S'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={!isVerified}
                        onClick={() => {
                          const pick = ICEBREAKER_PROMPTS[Math.floor(Math.random() * ICEBREAKER_PROMPTS.length)];
                          handleSendMessage(null, `Icebreaker: ${pick}`, 'icebreaker');
                        }}
                      >
                        <Sparkles size={14} color="var(--terracotta)" /> Drop icebreaker
                      </button>
                    </div>

                    <div className="chat-window">
                      <div className="chat-messages">
                        {messages.map((msg) => {
                          const isMine = msg.sender_id === user?.id;
                          const cls =
                            msg.message_type === 'system'
                              ? 'system'
                              : msg.message_type === 'icebreaker'
                                ? 'icebreaker'
                                : isMine
                                  ? 'mine'
                                  : '';
                          return (
                            <div key={msg.id} className={`chat-bubble ${cls}`}>
                              {msg.message_type === 'text' && !isMine && (
                                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--terracotta)', marginBottom: 2 }}>
                                  {msg.sender_name}{' '}
                                  {msg.sender_college && (
                                    <span style={{ fontWeight: 400, color: 'var(--slate-light)' }}>
                                      · {msg.sender_college.split(' ')[0]}
                                    </span>
                                  )}
                                </div>
                              )}
                              <div>{msg.body}</div>
                              <div
                                className="mono"
                                style={{
                                  fontSize: 10,
                                  marginTop: 4,
                                  opacity: isMine ? 0.72 : 0.55,
                                  textAlign: isMine ? 'right' : 'left',
                                }}
                              >
                                {formatTimeShort(msg.created_at)}
                              </div>
                            </div>
                          );
                        })}
                        <div ref={chatEndRef} />
                      </div>
                      <form className="chat-composer" onSubmit={handleSendMessage}>
                        <input
                          className="input"
                          placeholder={isVerified ? 'Say hello or suggest a cafe table time…' : 'Verify your ID to send messages'}
                          disabled={!isVerified}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                        />
                        <button className="btn btn-primary" type="submit" disabled={!isVerified || !draft.trim()}>
                          <Send size={15} />
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* CAFE EVENTS FEED */}
      {tab === 'events' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <span className="eyebrow">Hosted cafe meetups</span>
            <h1 style={{ fontSize: 32, marginTop: 4 }}>Events &amp; Slots</h1>
            <p className="muted">Small-batch tables curated by OffCampus Event Managers across Pune.</p>
          </div>

          <div className="grid-2">
            {events.map((ev) => {
              const rsvped = ev.my_rsvp === 'confirmed' || ev.my_rsvp === 'waitlisted';
              return (
                <div key={ev.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-terracotta">₹{ev.budget_band} · {labelFor(CAFE_VIBE_OPTIONS, ev.vibe_tag)}</span>
                    {rsvped ? <StatusBadge status={ev.my_rsvp} /> : <span className="muted" style={{ fontSize: 12.5 }}>{ev.rsvp_count}/{ev.capacity} seats</span>}
                  </div>
                  <h3 style={{ fontSize: 22 }}>{ev.title}</h3>
                  <p className="muted" style={{ fontSize: 14, flex: 1 }}>{ev.description}</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13.5, color: 'var(--cocoa)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} color="var(--terracotta)" /> {ev.cafe_name}{ev.cafe_address ? ` · ${ev.cafe_address}` : ''}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Calendar size={14} color="var(--sage)" /> {formatEventDate(ev.event_date)} ({ev.duration_minutes} mins)
                    </span>
                  </div>
                  {rsvped && ev.my_checkin_code && (
                    <QrPass code={ev.my_checkin_code} size={86} />
                  )}
                  <div style={{ paddingTop: 6 }}>
                    <button
                      className={`btn ${rsvped ? 'btn-secondary' : 'btn-primary'}`}
                      style={{ width: '100%' }}
                      disabled={busy || ev.status !== 'open'}
                      onClick={() => handleRsvp(ev)}
                    >
                      {ev.status !== 'open'
                        ? 'Slot closed'
                        : rsvped
                          ? 'Cancel RSVP'
                          : isVerified
                            ? 'Reserve my seat'
                            : 'Verify ID to RSVP'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PROFILE & ID VERIFICATION */}
      {tab === 'profile' && profileForm && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <span className="eyebrow">Identity &amp; safety</span>
            <h1 style={{ fontSize: 32, marginTop: 4 }}>Profile &amp; ID Verification</h1>
            <p className="muted">You can always update your vibe and preferences—even while verification is pending.</p>
          </div>

          <div className="card-latte" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={22} color={isVerified ? 'var(--sage)' : 'var(--ochre)'} />
                <div>
                  <h3 style={{ fontSize: 20 }}>College ID Verification</h3>
                  <div className="muted" style={{ fontSize: 13 }}>Private Supabase bucket: <code className="mono">college-ids</code></div>
                </div>
              </div>
              <StatusBadge status={user?.verification_status || 'unverified'} />
            </div>

            {user?.verification_rejection_reason && user?.verification_status === 'rejected' && (
              <div className="alert alert-clay">
                <span><strong>Admin note:</strong> {user.verification_rejection_reason}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
              {latestVerification?.signed_url && (
                <IdPreview
                  url={latestVerification.signed_url}
                  storagePath={latestVerification.storage_path}
                  alt="Submitted college ID"
                  compact
                />
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 220 }}>
                <p style={{ fontSize: 14, color: 'var(--cocoa)' }}>
                  {isVerified
                    ? 'Your student identity is confirmed. Full access to cohort matching, group chats, and cafe RSVPs is active.'
                    : 'Upload a clear photo or PDF of your valid college ID card. Admins inspect it via short-lived signed URLs.'}
                </p>
                {!isVerified && (
                  <label className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
                    <UploadCloud size={15} />
                    <span>{busy ? 'Uploading…' : user?.verification_status === 'pending' ? 'Replace submitted ID' : 'Upload College ID'}</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" style={{ display: 'none' }} onChange={handleUploadId} />
                  </label>
                )}
              </div>
            </div>
          </div>

          <form className="card" onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h3 style={{ fontSize: 22 }}>Edit Matching Profile</h3>
            <div className="grid-2">
              <div className="field">
                <label>Display name</label>
                <input className="input" value={profileForm.display_name} onChange={(e) => setProfileForm({ ...profileForm, display_name: e.target.value })} />
              </div>
              <div className="field">
                <label>College name</label>
                <input className="input" value={profileForm.college_name} onChange={(e) => setProfileForm({ ...profileForm, college_name: e.target.value })} />
              </div>
              <div className="field">
                <label>Branch / degree</label>
                <input className="input" value={profileForm.branch_degree} onChange={(e) => setProfileForm({ ...profileForm, branch_degree: e.target.value })} />
              </div>
              <div className="field">
                <label>City / area</label>
                <input className="input" value={profileForm.city_area} onChange={(e) => setProfileForm({ ...profileForm, city_area: e.target.value })} />
              </div>
            </div>

            <div className="field">
              <label>Bio</label>
              <textarea className="textarea" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} />
            </div>

            <div className="grid-3">
              <div className="field">
                <label>Drink preference</label>
                <select className="select" value={profileForm.drink_preference} onChange={(e) => setProfileForm({ ...profileForm, drink_preference: e.target.value })}>
                  {DRINK_OPTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Budget band</label>
                <select className="select" value={profileForm.budget_band} onChange={(e) => setProfileForm({ ...profileForm, budget_band: e.target.value })}>
                  {BUDGET_OPTIONS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Cafe vibe</label>
                <select className="select" value={profileForm.cafe_vibe} onChange={(e) => setProfileForm({ ...profileForm, cafe_vibe: e.target.value })}>
                  {CAFE_VIBE_OPTIONS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Conversation style</label>
                <select className="select" value={profileForm.conversation_style} onChange={(e) => setProfileForm({ ...profileForm, conversation_style: e.target.value })}>
                  {CONVERSATION_STYLES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Energy timing</label>
                <select className="select" value={profileForm.energy_timing} onChange={(e) => setProfileForm({ ...profileForm, energy_timing: e.target.value })}>
                  {ENERGY_TIMINGS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Interests</label>
              <div className="chip-group">
                {Array.from(new Set([...INTEREST_OPTIONS, ...profileForm.interests])).map((tag) => (
                  <button
                    type="button"
                    key={tag}
                    className={`chip ${profileForm.interests.includes(tag) ? 'selected' : ''}`}
                    onClick={() => toggleInterest(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="toggle-row">
              <div>
                <strong style={{ fontSize: 14 }}>Cross-college diversity boost</strong>
                <div className="muted" style={{ fontSize: 12.5 }}>Keep my cohorts mixed across different colleges.</div>
              </div>
              <button
                type="button"
                className={`switch ${profileForm.cross_college_diversity ? 'on' : ''}`}
                onClick={() => setProfileForm({ ...profileForm, cross_college_diversity: !profileForm.cross_college_diversity })}
              />
            </div>

            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                <UserCheck size={16} /> Save changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report / Block Modal */}
      <Modal
        open={reportModal.open}
        onClose={() => setReportModal({ open: false, member: null, action_type: 'report' })}
        title={reportModal.action_type === 'block' ? `Block ${reportModal.member?.display_name}` : `Report ${reportModal.member?.display_name}`}
        subtitle={
          reportModal.action_type === 'block'
            ? 'You will not be matched with this student in future cohorts, and our safety team will be notified.'
            : 'Reports are private and reviewed promptly by OffCampus admins.'
        }
      >
        <form onSubmit={submitReport} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {reportModal.action_type === 'report' && (
            <div className="field">
              <label>Category</label>
              <select className="select" value={reportCategory} onChange={(e) => setReportCategory(e.target.value)}>
                <option value="harassment">Harassment or discomfort</option>
                <option value="safety">Safety concern</option>
                <option value="fake_id">Suspected fake student ID</option>
                <option value="no_show">Repeated no-show</option>
                <option value="spam">Spam or promotion</option>
                <option value="other">Other</option>
              </select>
            </div>
          )}
          <div className="field">
            <label>Short reason</label>
            <textarea
              className="textarea"
              required
              placeholder="Share what happened so our team can act quickly."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setReportModal({ open: false, member: null, action_type: 'report' })}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger">
              {reportModal.action_type === 'block' ? 'Confirm Block' : 'Submit Report'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
