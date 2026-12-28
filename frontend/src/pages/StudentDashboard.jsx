import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Calendar,
  Check,
  Coffee,
  Compass,
  Flag,
  LayoutGrid,
  LogOut,
  MapPin,
  MessageCircle,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  UserCircle2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  BUDGET_OPTIONS,
  CAFE_VIBE_OPTIONS,
  CONVERSATION_STYLES,
  DEGREE_BRANCH_OPTIONS,
  DRINK_OPTIONS,
  EDITORIAL_IMAGES,
  ENERGY_TIMINGS,
  ICEBREAKER_PROMPTS,
  INTEREST_OPTIONS,
  formatEventDate,
  formatGroupSize,
  formatMultiPref,
  formatTimeShort,
  labelFor,
} from '../lib/constants';
import AppShell from '../components/AppShell';
import Avatar from '../components/Avatar';
import CampusMatchModal from '../components/CampusMatchModal';
import CollegeSelect from '../components/CollegeSelect';
import IdPreview from '../components/IdPreview';
import Modal from '../components/Modal';
import MultiPrefChips from '../components/MultiPrefChips';
import QrPass from '../components/QrPass';
import SearchableSelect from '../components/SearchableSelect';
import StatusBadge from '../components/StatusBadge';

const EVENT_BANNERS = [
  EDITORIAL_IMAGES.heroCafe,
  EDITORIAL_IMAGES.eventGathering,
  EDITORIAL_IMAGES.campusCourtyard,
  EDITORIAL_IMAGES.communityStudy,
];

const CAMPUS_BANNERS = [
  EDITORIAL_IMAGES.campusCourtyard,
  EDITORIAL_IMAGES.communityStudy,
  EDITORIAL_IMAGES.heroCafe,
  EDITORIAL_IMAGES.opportunitiesStudio,
  EDITORIAL_IMAGES.eventGathering,
];

export default function StudentDashboard() {
  const { user, setUser, latestVerification, refreshMe } = useAuth();
  const [tab, setTab] = useState('overview');
  const [events, setEvents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // Discovery states (communities, campuses, people, events filters)
  const [communitySearch, setCommunitySearch] = useState('');
  const [communityCat, setCommunityCat] = useState('All');
  const [activeCommunity, setActiveCommunity] = useState(null);
  const [createCommOpen, setCreateCommOpen] = useState(false);
  const [commForm, setCommForm] = useState({
    name: '',
    category: 'Culture & Arts',
    description: '',
    cadence: '',
    tags: '',
  });

  const [campusSearch, setCampusSearch] = useState('');
  const [activeCampus, setActiveCampus] = useState(null);

  const [eventSearch, setEventSearch] = useState('');
  const [eventVibeFilter, setEventVibeFilter] = useState('all');

  const [connectedIds, setConnectedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cc_connected_peers') || '[]');
    } catch {
      return [];
    }
  });

  // Report / Block modal
  const [reportModal, setReportModal] = useState({ open: false, member: null, action_type: 'report' });
  const [reportCategory, setReportCategory] = useState('harassment');
  const [reportReason, setReportReason] = useState('');

  // Spotify-inspired Campus Match Reveal modal
  const [matchRevealPeer, setMatchRevealPeer] = useState(null);

  // Profile quick edit state
  const [profileForm, setProfileForm] = useState(null);
  const chatEndRef = useRef(null);

  const isVerified = user?.verification_status === 'approved';

  const notify = (msg, tone = 'sage') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    try {
      localStorage.setItem('cc_joined_communities', JSON.stringify(joinedCommunities));
    } catch {
      // ignore
    }
  }, [joinedCommunities]);

  useEffect(() => {
    try {
      localStorage.setItem('cc_connected_peers', JSON.stringify(connectedIds));
    } catch {
      // ignore
    }
  }, [connectedIds]);

  const loadData = useCallback(async () => {
    try {
      const [evRes, grRes, cpRes, cmRes] = await Promise.all([
        api.events(),
        api.groups(),
        api.campuses().catch(() => ({ campuses: [] })),
        api.communities().catch(() => ({ communities: [] })),
      ]);
      setEvents(evRes.events || []);
      const grList = grRes.groups || [];
      setGroups(grList);
      setCampuses(
        (cpRes.campuses || []).map((c, idx) => ({
          ...c,
          image: CAMPUS_BANNERS[idx % CAMPUS_BANNERS.length],
        }))
      );
      setCommunities(
        (cmRes.communities || []).map((c, idx) => ({
          ...c,
          image: CAMPUS_BANNERS[(idx + 1) % CAMPUS_BANNERS.length],
        }))
      );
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
        preferred_group_size: user.preferred_group_size ?? 4,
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

  // Derived unique peers from active groups (real backend data)
  const discoveredPeers = useMemo(() => {
    const map = new Map();
    groups.forEach((g) => {
      (g.members || []).forEach((m) => {
        if (m.user_id !== user?.id && !map.has(m.user_id)) {
          map.set(m.user_id, { ...m, group_name: g.name, group_id: g.id, group: g, compatibility_score: g.compatibility_score });
        }
      });
    });
    return Array.from(map.values());
  }, [groups, user?.id]);

  const joinedCommunities = useMemo(
    () => communities.filter((c) => c.joined).map((c) => c.id),
    [communities]
  );

  const filteredCommunities = useMemo(() => {
    const q = communitySearch.trim().toLowerCase();
    return communities.filter((c) => {
      const matchCat = communityCat === 'All' || c.category === communityCat;
      const matchQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchCat && matchQ;
    });
  }, [communities, communitySearch, communityCat]);

  const filteredCampuses = useMemo(() => {
    const q = campusSearch.trim().toLowerCase();
    if (!q) return campuses;
    return campuses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.area || '').toLowerCase().includes(q) ||
        (c.top_interests || []).some((tag) => tag.toLowerCase().includes(q)) ||
        (c.branches || []).some((br) => br.toLowerCase().includes(q))
    );
  }, [campusSearch, campuses]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((ev) => {
      const matchVibe = eventVibeFilter === 'all' || ev.vibe_tag === eventVibeFilter;
      const matchQ =
        !q ||
        ev.title?.toLowerCase().includes(q) ||
        ev.cafe_name?.toLowerCase().includes(q) ||
        ev.description?.toLowerCase().includes(q);
      return matchVibe && matchQ;
    });
  }, [events, eventSearch, eventVibeFilter]);

  const toggleJoinCommunity = async (circle) => {
    const action = circle.joined ? 'leave' : 'join';
    try {
      await api.toggleCommunityMembership(circle.id, action);
      await loadData();
      setActiveCommunity((prev) => (prev?.id === circle.id ? { ...prev, joined: action === 'join' } : prev));
      notify(action === 'leave' ? `Left ${circle.name}.` : `Joined ${circle.name}!`, action === 'leave' ? 'ochre' : 'sage');
    } catch (err) {
      notify(err.message || 'Could not update community membership.', 'clay');
    }
  };

  const handleCreateCommunity = async (e) => {
    e.preventDefault();
    if (!commForm.name.trim()) return;
    setBusy(true);
    try {
      await api.createCommunity({
        name: commForm.name.trim(),
        category: commForm.category,
        description: commForm.description.trim(),
        cadence: commForm.cadence.trim(),
        tags: commForm.tags,
      });
      setCommForm({ name: '', category: 'Culture & Arts', description: '', cadence: '', tags: '' });
      setCreateCommOpen(false);
      await loadData();
      notify('Community created! Students across campuses can join now.', 'sage');
    } catch (err) {
      notify(err.message || 'Could not create community.', 'clay');
    } finally {
      setBusy(false);
    }
  };

  const toggleConnectPeer = (peer) => {
    setConnectedIds((prev) => {
      const exists = prev.includes(peer.user_id);
      notify(
        exists ? `Connection request withdrawn.` : `Connection request sent to ${peer.display_name}!`,
        exists ? 'ochre' : 'cyan'
      );
      return exists ? prev.filter((id) => id !== peer.user_id) : [...prev, peer.user_id];
    });
  };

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
          : 'Report submitted privately to Campus Connect admins.',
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
    { key: 'overview', label: 'Home', icon: LayoutGrid },
    { key: 'groups', label: 'Match Circles', icon: MessageCircle, badge: groups.length },
    { key: 'communities', label: 'Communities', icon: Sparkles },
    { key: 'campuses', label: 'Campuses', icon: Compass },
    { key: 'people', label: 'People', icon: Users },
    { key: 'events', label: 'Events', icon: Calendar },
    { key: 'profile', label: 'Profile & ID', icon: UserCircle2 },
  ];

  const verificationBanner = !isVerified && (
    <div
      className={`alert ${user?.verification_status === 'rejected' ? 'alert-clay' : 'alert-ochre'} anim-enter`}
      style={{ marginBottom: 22, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}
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
              ? 'Explore communities, campuses, and events while our team verifies your ID.'
              : user?.verification_status === 'rejected'
                ? user?.verification_rejection_reason || 'Please upload a clearer photo of your valid student ID.'
                : 'Upload once to our private storage vault to unlock group chat, matching, and event RSVPs.'}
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
    <AppShell navItems={navItems} activeKey={tab} onSelect={setTab} subtitle="Student Space">
      {toast && (
        <div className={`alert alert-${toast.tone} toast-floating`}>
          <span>{toast.msg}</span>
        </div>
      )}

      {verificationBanner}

      {/* ============================================
          HOME / DASHBOARD
          ============================================ */}
      {tab === 'overview' && (
        <div key="overview" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {/* Personalized Editorial Welcome */}
          <div className="grid-asym" style={{ alignItems: 'stretch' }}>
            <div className="card-latte" style={{ borderRadius: 26, padding: 'clamp(24px, 3vw, 34px)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span className="eyebrow" style={{ color: 'var(--apricot-deep)' }}>Your digital campus</span>
                <StatusBadge status={user?.verification_status || 'unverified'} />
              </div>

              <div>
                <h1 style={{ fontSize: 'clamp(30px, 3.6vw, 44px)', fontWeight: 500 }}>
                  Welcome back, {user?.display_name || user?.full_name || 'friend'}.
                </h1>
                <p className="muted" style={{ marginTop: 8, fontSize: 15 }}>
                  {user?.college_name || 'Set your college'} · {user?.city_area || 'Pune'} ·{' '}
                  {formatMultiPref(DRINK_OPTIONS, user?.drink_preference)}
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button className="btn btn-primary btn-sm" onClick={() => setTab('groups')}>
                  <MessageCircle size={15} /> Open match circles
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setTab('communities')}>
                  <Sparkles size={15} /> Browse communities
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setTab('campuses')}>
                  Explore campuses →
                </button>
              </div>
            </div>

            <div className="photo-card" style={{ borderRadius: 26 }}>
              <div className="photo-frame" style={{ height: '100%', minHeight: 230 }}>
                <img src={EDITORIAL_IMAGES.heroCafe} alt="Students gathered at a sunlit cafe" />
                <div className="photo-overlay-top">
                  <span className="badge badge-glass">Weekly drop</span>
                  <span className="badge badge-espresso">{groups.length} active</span>
                </div>
                <div className="photo-overlay-bottom">
                  <div className="mono" style={{ fontSize: 11, opacity: 0.9 }}>FEATURED THIS WEEK</div>
                  <div className="font-display" style={{ fontSize: 22, color: '#fff', marginTop: 4 }}>
                    {groups[0]?.name || 'Cross-College Coffee Tables'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Soft Pastel Snapshot Row */}
          <div className="grid-3">
            <div className="card-cyan" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow" style={{ color: 'var(--cyan-deep)' }}>Active Circles</span>
                <Users size={17} color="var(--cyan-deep)" />
              </div>
              <div className="stat-num">{groups.length}</div>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {groups[0]?.meetup_slot || 'Fresh cross-college cohorts drop weekly.'}
              </p>
            </div>

            <div className="card-olive" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow" style={{ color: 'var(--olive-deep)' }}>Your RSVPs</span>
                <Calendar size={17} color="var(--olive-deep)" />
              </div>
              <div className="stat-num">{events.filter((e) => e.my_rsvp === 'confirmed').length}</div>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {events.length} open events across partner cafes.
              </p>
            </div>

            <div className="card-pink" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow" style={{ color: 'var(--pink-deep)' }}>Communities</span>
                <Sparkles size={17} color="var(--pink-deep)" />
              </div>
              <div className="stat-num">{joinedCommunities.length}</div>
              <p className="muted" style={{ fontSize: 13.5 }}>
                {communities.length === 0
                  ? 'Create the first student circle.'
                  : `${communities.length} student-led ${communities.length === 1 ? 'community' : 'communities'} live.`}
              </p>
            </div>
          </div>

          {/* Suggested People & Trending Discussions */}
          <div className="grid-asym">
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <span className="eyebrow">Recommended connections</span>
                  <h2 style={{ fontSize: 24, marginTop: 2 }}>Students in your circles</h2>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setTab('people')}>See all</button>
              </div>
              {discoveredPeers.length === 0 ? (
                <p className="muted" style={{ fontSize: 14 }}>
                  Once verified and matched into a cohort, you&apos;ll see peers from other campuses right here.
                </p>
              ) : (
                <div className="grid-2" style={{ gap: 12 }}>
                  {discoveredPeers.slice(0, 4).map((peer) => {
                    const isConnected = connectedIds.includes(peer.user_id);
                    return (
                      <div key={peer.user_id} className="card-soft" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar name={peer.display_name} size={42} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{peer.display_name}</div>
                          <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {peer.college_name}
                          </div>
                        </div>
                        <button
                          className="btn btn-accent btn-sm"
                          style={{ padding: '6px 10px' }}
                          title="Reveal Campus Match"
                          onClick={() => setMatchRevealPeer(peer)}
                        >
                          <Sparkles size={14} />
                        </button>
                        <button
                          className={`btn btn-sm ${isConnected ? 'btn-sage' : 'btn-secondary'}`}
                          style={{ padding: '6px 10px' }}
                          onClick={() => toggleConnectPeer(peer)}
                        >
                          {isConnected ? <Check size={14} /> : <UserPlus size={14} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span className="eyebrow" style={{ color: 'var(--pink-deep)' }}>Communities</span>
                  <h2 style={{ fontSize: 24, marginTop: 2 }}>Discussions</h2>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setTab('communities')}>Open</button>
              </div>
              <div className="card-soft" style={{ padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                <Sparkles size={22} color="var(--coral)" />
                <strong style={{ fontSize: 14.5 }}>Growing organically with students</strong>
                <p className="muted" style={{ fontSize: 13, maxWidth: 320 }}>
                  Community feeds unlock automatically as more students across campuses join and share interests.
                </p>
              </div>
            </div>
          </div>

          {/* Live Campus Discovery Strip (real joined colleges only) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <span className="eyebrow" style={{ color: 'var(--olive-deep)' }}>Live campuses</span>
                <h2 style={{ fontSize: 26, marginTop: 2 }}>Colleges on Campus Connect</h2>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setTab('campuses')}>All campuses →</button>
            </div>
            {campuses.length === 0 ? (
              <div className="card" style={{ padding: 28, textAlign: 'center' }}>
                <p className="muted" style={{ fontSize: 14 }}>
                  Colleges appear here automatically as students complete their profiles.
                </p>
              </div>
            ) : (
              <div className="grid-3">
                {campuses.slice(0, 3).map((campus) => (
                  <button
                    key={campus.id}
                    type="button"
                    className="photo-card"
                    style={{ textAlign: 'left', cursor: 'pointer', padding: 0 }}
                    onClick={() => { setActiveCampus(campus); setTab('campuses'); }}
                  >
                    <div className="photo-frame" style={{ height: 150 }}>
                      <img src={campus.image} alt={campus.name} />
                      <div className="photo-overlay-top">
                        <span className="badge badge-glass">{campus.short}</span>
                        <span className="badge badge-espresso">
                          {campus.student_count} {campus.student_count === 1 ? 'student' : 'students'}
                        </span>
                      </div>
                    </div>
                    <div style={{ padding: 16 }}>
                      <div style={{ fontWeight: 600, fontSize: 15.5 }}>{campus.name}</div>
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>{campus.area}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================
          COMMUNITIES
          ============================================ */}
      {tab === 'communities' && (
        <div key="communities" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--pink-deep)' }}>Interest-based circles</span>
              <h1 style={{ fontSize: 34, marginTop: 4 }}>Communities</h1>
              <p className="muted">Join small cross-campus groups built around shared hobbies, discussions, and weekend meetups.</p>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', minWidth: 220 }}>
                <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: 12 }} />
                <input
                  className="input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Search circles or tags…"
                  value={communitySearch}
                  onChange={(e) => setCommunitySearch(e.target.value)}
                />
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setCreateCommOpen(true)}>
                <Sparkles size={15} /> Create community
              </button>
            </div>
          </div>

          <div className="seg-tabs">
            {['All', 'Tech & Startups', 'Culture & Arts', 'Creative', 'Wellness & Play', 'Academics', 'Other'].map((cat) => (
              <button key={cat} className={`seg-tab ${communityCat === cat ? 'active' : ''}`} onClick={() => setCommunityCat(cat)}>
                {cat}
              </button>
            ))}
          </div>

          {filteredCommunities.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '56px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 54, height: 54, borderRadius: 16, background: 'var(--pink-soft)', display: 'grid', placeItems: 'center' }}>
                <Sparkles size={24} color="var(--pink-deep)" />
              </div>
              <h3 style={{ fontSize: 24 }}>{communities.length === 0 ? 'No communities yet — start the first one!' : 'No matching communities'}</h3>
              <p className="muted" style={{ maxWidth: 440, fontSize: 14.5 }}>
                {communities.length === 0
                  ? 'No pre-made dummy groups here. Create your own interest circle and students from any campus can discover and join it.'
                  : 'Try another filter or start a new community for your interest.'}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
                <button className="btn btn-primary btn-sm" onClick={() => setCreateCommOpen(true)}>
                  Create community
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setTab('events')}>
                  Explore events
                </button>
              </div>
            </div>
          ) : (
            <div className="grid-2">
              {filteredCommunities.map((circle) => (
                <div key={circle.id} className="photo-card">
                  <div className="photo-frame" style={{ height: 190 }}>
                    <img src={circle.image} alt={circle.name} />
                    <div className="photo-overlay-top">
                      <span className="badge badge-glass">{circle.category}</span>
                      {circle.joined && <span className="badge" style={{ background: 'var(--olive)', color: 'var(--text-primary)' }}>Joined</span>}
                    </div>
                  </div>
                  <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
                    <div>
                      <h3 style={{ fontSize: 23 }}>{circle.name}</h3>
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                        {circle.cadence ? `${circle.cadence} · ` : ''}
                        {circle.member_count} {circle.member_count === 1 ? 'member' : 'members'}
                        {circle.creator_name ? ` · Started by ${circle.creator_name}` : ''}
                      </div>
                    </div>
                    <p className="muted" style={{ fontSize: 14, flex: 1 }}>
                      {circle.description || 'Student-led cross-campus interest circle.'}
                    </p>
                    {(circle.tags || []).length > 0 && (
                      <div className="chip-group">
                        {circle.tags.map((t) => (
                          <span key={t} className="badge badge-neutral" style={{ fontSize: 11.5 }}>{t}</span>
                        ))}
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 6 }}>
                      <div className="avatar-stack">
                        {(circle.members_preview || []).map((m, idx) => (
                          <Avatar key={`${circle.id}-${idx}`} name={m} size={30} style={{ border: '2px solid #fff' }} />
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setActiveCommunity(circle)}>
                          Details
                        </button>
                        <button
                          className={`btn btn-sm ${circle.joined ? 'btn-sage' : 'btn-primary'}`}
                          onClick={() => toggleJoinCommunity(circle)}
                        >
                          {circle.joined ? 'Joined' : 'Join circle'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================
          CAMPUS DISCOVERY
          ============================================ */}
      {tab === 'campuses' && (
        <div key="campuses" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--olive-deep)' }}>Cross-college explorer</span>
              <h1 style={{ fontSize: 34, marginTop: 4 }}>Campus Discovery</h1>
              <p className="muted">Explore neighboring college cultures, active student clubs, and favorite hangout zones.</p>
            </div>
            <div style={{ position: 'relative', minWidth: 240 }}>
              <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: 12 }} />
              <input
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="Search college or area…"
                value={campusSearch}
                onChange={(e) => setCampusSearch(e.target.value)}
              />
            </div>
          </div>

          {filteredCampuses.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '56px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 54, height: 54, borderRadius: 16, background: 'var(--olive-soft)', display: 'grid', placeItems: 'center' }}>
                <Compass size={24} color="var(--olive-deep)" />
              </div>
              <h3 style={{ fontSize: 24 }}>{campusSearch ? 'No matching campuses yet' : 'Campuses appear as students join'}</h3>
              <p className="muted" style={{ maxWidth: 430, fontSize: 14.5 }}>
                {campusSearch
                  ? `No students from "${campusSearch}" have joined yet.`
                  : 'Only real campuses with active Campus Connect students appear here.'}
              </p>
            </div>
          ) : (
            <div className="grid-3">
              {filteredCampuses.map((campus) => (
                <div key={campus.id} className="photo-card">
                  <div className="photo-frame" style={{ height: 185 }}>
                    <img src={campus.image} alt={campus.name} />
                    <div className="photo-overlay-top">
                      <span className="badge badge-glass">{campus.area}</span>
                      <span className="badge badge-espresso">{campus.short}</span>
                    </div>
                  </div>
                  <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                    <h3 style={{ fontSize: 20 }}>{campus.name}</h3>
                    <p className="muted" style={{ fontSize: 13.5, flex: 1 }}>
                      {campus.student_count} {campus.student_count === 1 ? 'student' : 'students'} joined
                      {campus.verified_count > 0 ? ` · ${campus.verified_count} verified` : ''}
                    </p>
                    {(campus.top_interests || []).length > 0 && (
                      <div className="chip-group">
                        {campus.top_interests.slice(0, 3).map((tag) => (
                          <span key={tag} className="badge badge-neutral" style={{ fontSize: 11.5 }}>{tag}</span>
                        ))}
                      </div>
                    )}
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      onClick={() => setActiveCampus(campus)}
                    >
                      Explore campus →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================
          PEOPLE DISCOVERY
          ============================================ */}
      {tab === 'people' && (
        <div key="people" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <span className="eyebrow" style={{ color: 'var(--cyan-deep)' }}>Verified peers</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>People Discovery</h1>
            <p className="muted">Connect with students from other campuses who share your interests and social energy.</p>
          </div>

          {discoveredPeers.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48 }}>
              <Users size={34} color="var(--text-muted)" style={{ marginBottom: 10 }} />
              <h3 style={{ fontSize: 22 }}>No matched peers yet</h3>
              <p className="muted" style={{ maxWidth: 420, margin: '8px auto 0' }}>
                Verify your college ID so we can introduce you to verified students across Pune colleges.
              </p>
            </div>
          ) : (
            <div className="grid-3">
              {discoveredPeers.map((peer) => {
                const isConnected = connectedIds.includes(peer.user_id);
                return (
                  <div key={peer.user_id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <Avatar name={peer.display_name} size={48} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 style={{ fontSize: 19 }}>{peer.display_name}</h3>
                        <div className="muted" style={{ fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {peer.college_name}
                        </div>
                      </div>
                    </div>

                    <div className="card-soft" style={{ padding: 12, fontSize: 13 }}>
                      <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Shared circle</div>
                      <div style={{ fontWeight: 600, marginTop: 2 }}>{peer.group_name}</div>
                      <span className="badge badge-sage" style={{ marginTop: 6, fontSize: 11 }}>{peer.compatibility_score}% vibe match</span>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-accent btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => setMatchRevealPeer(peer)}
                      >
                        <Sparkles size={14} /> Match Reveal
                      </button>
                      <button
                        className={`btn btn-sm ${isConnected ? 'btn-sage' : 'btn-primary'}`}
                        style={{ flex: 1 }}
                        onClick={() => toggleConnectPeer(peer)}
                      >
                        {isConnected ? <><Check size={14} /> Connected</> : <><UserPlus size={14} /> Connect</>}
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setTab('groups')}
                        title="Open group chat"
                      >
                        <MessageCircle size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================
          MATCH GROUPS & CHAT (preserves full backend API)
          ============================================ */}
      {tab === 'groups' && (
        <div key="groups" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <span className="eyebrow">Cross-college cohorts</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>My Match Circles</h1>
            <p className="muted">Chat with your cohort, vote in the meetup poll, and keep the table safe.</p>
          </div>

          {groups.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48 }}>
              <Users size={34} color="var(--text-muted)" style={{ marginBottom: 10 }} />
              <h3 style={{ fontSize: 22 }}>No active match circle yet</h3>
              <p className="muted" style={{ maxWidth: 420, margin: '8px auto 0' }}>
                {isVerified
                  ? 'You are verified and ready! Admins run fresh cross-college cafe cohorts every week.'
                  : 'Complete your college ID verification so you can be included in the next cohort run.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 310px) 1fr', gap: 18, alignItems: 'start' }} className="groups-grid">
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
                        borderColor: active ? 'var(--text-primary)' : 'var(--border-color)',
                        background: active ? 'var(--apricot-soft)' : 'var(--bg-card)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--coral-deep)', fontWeight: 600 }}>{g.cohort_code}</span>
                        <span className="badge badge-sage" style={{ fontSize: 11 }}>{g.compatibility_score}%</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 15.5, color: 'var(--text-primary)', marginTop: 6 }}>{g.name}</div>
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>{g.meetup_slot}</div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                        {g.member_count} students · {g.colleges.length} colleges
                      </div>
                    </button>
                  );
                })}
              </div>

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
                            <MapPin size={14} color="var(--coral-deep)" /> {selectedGroup.cafe_suggestion}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Calendar size={14} color="var(--cyan-deep)" /> {selectedGroup.meetup_slot}
                          </span>
                        </div>
                      </div>
                      <button className="btn btn-danger btn-sm" onClick={handleLeaveGroup}>
                        <LogOut size={14} /> Leave
                      </button>
                    </div>

                    <div className="card-coral" style={{ fontSize: 13.5, padding: 14 }}>
                      <span className="eyebrow" style={{ fontSize: 10, display: 'block', marginBottom: 3 }}>Why you matched</span>
                      {selectedGroup.match_reason}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.09em' }}>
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

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.09em' }}>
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
                                  title="Reveal Campus Match"
                                  onClick={() =>
                                    setMatchRevealPeer({
                                      ...m,
                                      group: selectedGroup,
                                      group_id: selectedGroup.id,
                                      group_name: selectedGroup.name,
                                      compatibility_score: selectedGroup.compatibility_score,
                                    })
                                  }
                                >
                                  <Sparkles size={14} color="var(--coral-deep)" />
                                </button>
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
                                  <Ban size={14} color="var(--text-muted)" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Group Chat */}
                  <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <MessageCircle size={18} color="var(--coral-deep)" />
                        <h3 style={{ fontSize: 19 }}>Group Chat</h3>
                        <span className="mono muted" style={{ fontSize: 10.5 }}>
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
                        <Sparkles size={14} color="var(--coral-deep)" /> Drop icebreaker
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
                                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--coral-deep)', marginBottom: 2 }}>
                                  {msg.sender_name}{' '}
                                  {msg.sender_college && (
                                    <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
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

      {/* ============================================
          EVENTS
          ============================================ */}
      {tab === 'events' && (
        <div key="events" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--cyan-deep)' }}>Hosted gatherings</span>
              <h1 style={{ fontSize: 34, marginTop: 4 }}>Events &amp; Cafe Slots</h1>
              <p className="muted">Small-batch tables curated by Campus Connect Event Managers.</p>
            </div>
            <div style={{ position: 'relative', minWidth: 230 }}>
              <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: 12 }} />
              <input
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="Search event or cafe…"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="seg-tabs">
            {[
              { key: 'all', label: 'All vibes' },
              { key: 'quiet_corner', label: 'Quiet corner' },
              { key: 'lively_cafe', label: 'Lively cafe' },
            ].map((v) => (
              <button key={v.key} className={`seg-tab ${eventVibeFilter === v.key ? 'active' : ''}`} onClick={() => setEventVibeFilter(v.key)}>
                {v.label}
              </button>
            ))}
          </div>

          <div className="grid-2">
            {filteredEvents.map((ev, idx) => {
              const rsvped = ev.my_rsvp === 'confirmed' || ev.my_rsvp === 'waitlisted';
              return (
                <div key={ev.id} className="photo-card">
                  <div className="photo-frame" style={{ height: 180 }}>
                    <img src={EVENT_BANNERS[idx % EVENT_BANNERS.length]} alt={ev.title} />
                    <div className="photo-overlay-top">
                      <span className="badge badge-glass">₹{ev.budget_band} · {labelFor(CAFE_VIBE_OPTIONS, ev.vibe_tag)}</span>
                      {rsvped ? <StatusBadge status={ev.my_rsvp} /> : <span className="badge badge-espresso">{ev.rsvp_count}/{ev.capacity} seats</span>}
                    </div>
                  </div>
                  <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
                    <h3 style={{ fontSize: 22 }}>{ev.title}</h3>
                    <p className="muted" style={{ fontSize: 14, flex: 1 }}>{ev.description}</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13.5, color: 'var(--text-primary)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={14} color="var(--coral-deep)" /> {ev.cafe_name}{ev.cafe_address ? ` · ${ev.cafe_address}` : ''}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={14} color="var(--cyan-deep)" /> {formatEventDate(ev.event_date)} ({ev.duration_minutes} mins)
                      </span>
                    </div>
                    {rsvped && ev.my_checkin_code && (
                      <QrPass code={ev.my_checkin_code} size={84} />
                    )}
                    <button
                      className={`btn ${rsvped ? 'btn-secondary' : 'btn-primary'}`}
                      style={{ width: '100%', marginTop: 4 }}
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

      {/* ============================================
          PROFILE & ID VERIFICATION
          ============================================ */}
      {tab === 'profile' && profileForm && (
        <div key="profile" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="card-latte" style={{ borderRadius: 26, display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <Avatar name={user?.display_name || user?.full_name} size={70} />
            <div style={{ flex: 1, minWidth: 200 }}>
              <h1 style={{ fontSize: 30 }}>{user?.display_name || user?.full_name}</h1>
              <div className="muted" style={{ fontSize: 14, marginTop: 2 }}>
                {user?.college_name || 'Set your college'} · {user?.branch_degree || 'Student'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <StatusBadge status={user?.verification_status || 'unverified'} />
                <span className="badge badge-cyan">{joinedCommunities.length} communities</span>
                <span className="badge badge-pink">{connectedIds.length} connections</span>
              </div>
            </div>
          </div>

          <div className="card-olive" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={22} color="var(--olive-deep)" />
                <div>
                  <h3 style={{ fontSize: 20 }}>College ID Verification</h3>
                  <div className="muted" style={{ fontSize: 13 }}>Private vault: <code className="mono">college-ids</code></div>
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
                <p style={{ fontSize: 14, color: 'var(--text-primary)' }}>
                  {isVerified
                    ? 'Your student identity is confirmed. Full access to circles, group chats, and event RSVPs is active.'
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
                <label>College / University</label>
                <CollegeSelect
                  value={profileForm.college_name}
                  onChange={(val) => setProfileForm({ ...profileForm, college_name: val })}
                />
              </div>
              <div className="field">
                <label>Branch / degree</label>
                <SearchableSelect
                  options={DEGREE_BRANCH_OPTIONS}
                  value={profileForm.branch_degree}
                  onChange={(val) => setProfileForm({ ...profileForm, branch_degree: val })}
                  placeholder="Search your branch or degree…"
                  searchPlaceholder="Type B.Tech, CSE, AI, BBA, Design, MBBS, LLB…"
                  otherLabel="Other (Enter branch / degree manually)"
                  customPlaceholder="Type your exact branch or degree"
                />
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

            <div className="grid-2">
              <div className="field">
                <label>Drink preference <span className="muted" style={{ fontWeight: 400 }}>(multi-select)</span></label>
                <MultiPrefChips
                  options={DRINK_OPTIONS}
                  value={profileForm.drink_preference}
                  onChange={(val) => setProfileForm({ ...profileForm, drink_preference: val })}
                  customPlaceholder="Add custom drink (e.g. Hot chocolate, Mocktail)"
                  otherLabel="Other"
                />
              </div>
              <div className="field">
                <label>Budget band <span className="muted" style={{ fontWeight: 400 }}>(multi-select)</span></label>
                <MultiPrefChips
                  options={BUDGET_OPTIONS}
                  value={profileForm.budget_band}
                  onChange={(val) => setProfileForm({ ...profileForm, budget_band: val })}
                  customPlaceholder="Add custom budget (e.g. ₹100–₹200, Any budget)"
                  otherLabel="Other"
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Cafe vibe</label>
                <select className="select" value={profileForm.cafe_vibe} onChange={(e) => setProfileForm({ ...profileForm, cafe_vibe: e.target.value })}>
                  {CAFE_VIBE_OPTIONS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Preferred table size</label>
                <select
                  className="select"
                  value={Number(profileForm.preferred_group_size)}
                  onChange={(e) => setProfileForm({ ...profileForm, preferred_group_size: Number(e.target.value) })}
                >
                  <option value={4}>4 students (Intimate corner)</option>
                  <option value={6}>6 students (Lively circle)</option>
                  <option value={0}>Any size works ({formatGroupSize(0)})</option>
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

      {/* Create Community Modal */}
      <Modal
        open={createCommOpen}
        onClose={() => setCreateCommOpen(false)}
        title="Create a Community"
        subtitle="Start a real cross-campus circle around something you love."
      >
        <form onSubmit={handleCreateCommunity} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Community name *</label>
            <input
              className="input"
              required
              minLength={2}
              maxLength={120}
              placeholder="e.g. Pune Indie Film Club"
              value={commForm.name}
              onChange={(e) => setCommForm({ ...commForm, name: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Category</label>
              <select
                className="select"
                value={commForm.category}
                onChange={(e) => setCommForm({ ...commForm, category: e.target.value })}
              >
                {['Tech & Startups', 'Culture & Arts', 'Creative', 'Wellness & Play', 'Academics', 'Other'].map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Meetup rhythm (optional)</label>
              <input
                className="input"
                maxLength={80}
                placeholder="e.g. Sundays · 5:00 PM"
                value={commForm.cadence}
                onChange={(e) => setCommForm({ ...commForm, cadence: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label>About this community</label>
            <textarea
              className="textarea"
              maxLength={500}
              placeholder="What do members talk about or do together?"
              value={commForm.description}
              onChange={(e) => setCommForm({ ...commForm, description: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Tags (comma-separated)</label>
            <input
              className="input"
              placeholder="e.g. cinema, photography, indie"
              value={commForm.tags}
              onChange={(e) => setCommForm({ ...commForm, tags: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateCommOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy || !commForm.name.trim()}>
              {busy ? 'Creating…' : 'Create community'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Community Detail Modal */}
      <Modal
        open={Boolean(activeCommunity)}
        onClose={() => setActiveCommunity(null)}
        title={activeCommunity?.name || ''}
        subtitle={
          activeCommunity
            ? `${activeCommunity.category}${activeCommunity.cadence ? ` · ${activeCommunity.cadence}` : ''} · ${activeCommunity.member_count || 1} ${activeCommunity.member_count === 1 ? 'member' : 'members'}`
            : ''
        }
      >
        {activeCommunity && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ borderRadius: 16, overflow: 'hidden', height: 180 }}>
              <img src={activeCommunity.image} alt={activeCommunity.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <p className="muted" style={{ fontSize: 14.5 }}>
              {activeCommunity.description || 'Student-led cross-campus interest circle.'}
            </p>
            {(activeCommunity.tags || []).length > 0 && (
              <div className="chip-group">
                {activeCommunity.tags.map((t) => <span key={t} className="badge badge-cyan">{t}</span>)}
              </div>
            )}
            <div className="card-soft" style={{ padding: 12, fontSize: 13 }}>
              Started by <strong>{activeCommunity.creator_name || 'Student'}</strong>
              {activeCommunity.creator_college ? ` · ${activeCommunity.creator_college}` : ''}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-secondary" onClick={() => setActiveCommunity(null)}>Close</button>
              <button
                className={`btn ${activeCommunity.joined ? 'btn-sage' : 'btn-primary'}`}
                onClick={() => toggleJoinCommunity(activeCommunity)}
              >
                {activeCommunity.joined ? 'Leave circle' : 'Join circle'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Campus Detail Modal */}
      <Modal
        open={Boolean(activeCampus)}
        onClose={() => setActiveCampus(null)}
        title={activeCampus?.name || ''}
        subtitle={
          activeCampus
            ? `${activeCampus.area} · ${activeCampus.student_count} ${activeCampus.student_count === 1 ? 'student' : 'students'} joined`
            : ''
        }
      >
        {activeCampus && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ borderRadius: 16, overflow: 'hidden', height: 190 }}>
              <img src={activeCampus.image} alt={activeCampus.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <p className="muted" style={{ fontSize: 14.5 }}>
              {activeCampus.verified_count > 0
                ? `${activeCampus.verified_count} verified student${activeCampus.verified_count === 1 ? '' : 's'} active from this campus.`
                : 'Students from this campus are currently onboarding & verifying their IDs.'}
            </p>
            {(activeCampus.branches || []).length > 0 && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>Programs represented</div>
                <div className="chip-group">
                  {activeCampus.branches.map((br) => <span key={br} className="badge badge-neutral">{br}</span>)}
                </div>
              </div>
            )}
            {(activeCampus.top_interests || []).length > 0 && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>Popular interests</div>
                <div className="chip-group">
                  {activeCampus.top_interests.map((tag) => <span key={tag} className="badge badge-olive">{tag}</span>)}
                </div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-secondary" onClick={() => setActiveCampus(null)}>Close</button>
              <button className="btn btn-primary" onClick={() => { setActiveCampus(null); setTab('people'); }}>
                Discover students
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Spotify-Inspired Campus Match Reveal */}
      <CampusMatchModal
        open={Boolean(matchRevealPeer)}
        onClose={() => setMatchRevealPeer(null)}
        currentUser={user}
        peer={matchRevealPeer}
        group={matchRevealPeer?.group || selectedGroup}
        isConnected={Boolean(matchRevealPeer && connectedIds.includes(matchRevealPeer.user_id))}
        onConnect={toggleConnectPeer}
        onOpenChat={() => {
          if (matchRevealPeer?.group_id) setSelectedGroupId(matchRevealPeer.group_id);
          setTab('groups');
        }}
        onNextMatch={
          discoveredPeers.length > 1
            ? () => {
                const idx = discoveredPeers.findIndex((p) => p.user_id === matchRevealPeer?.user_id);
                const nextPeer = discoveredPeers[(idx + 1) % discoveredPeers.length];
                setMatchRevealPeer(nextPeer);
              }
            : null
        }
      />

      {/* Report / Block Modal */}
      <Modal
        open={reportModal.open}
        onClose={() => setReportModal({ open: false, member: null, action_type: 'report' })}
        title={reportModal.action_type === 'block' ? `Block ${reportModal.member?.display_name}` : `Report ${reportModal.member?.display_name}`}
        subtitle={
          reportModal.action_type === 'block'
            ? 'You will not be matched with this student in future cohorts, and our safety team will be notified.'
            : 'Reports are private and reviewed promptly by Campus Connect admins.'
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
