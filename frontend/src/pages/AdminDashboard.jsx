import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  LayoutGrid,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  UserCog,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import AppShell from '../components/AppShell';
import IdPreview from '../components/IdPreview';
import Modal from '../components/Modal';
import { DashboardSkeleton } from '../components/Skeleton';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboard() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState({});
  const [verifications, setVerifications] = useState([]);
  const [groups, setGroups] = useState([]);
  const [reports, setReports] = useState([]);
  const [students, setStudents] = useState([]);
  const [cafeApps, setCafeApps] = useState([]);
  const [team, setTeam] = useState({ admins: [], event_managers: [], students: [], members: [], invites: [], audit_logs: [], active_admin_count: 1 });
  const [teamFilter, setTeamFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [previewItem, setPreviewItem] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const [cafeReviewItem, setCafeReviewItem] = useState(null);
  const [cafeReviewNote, setCafeReviewNote] = useState('');
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    cafe_name: '', area_address: '', city: 'Pune', contact_name: '', contact_email: '', contact_phone: '', notes: '',
  });

  const [promoteEmail, setPromoteEmail] = useState('');
  const [promoteRole, setPromoteRole] = useState('admin');
  const [promoteNotes, setPromoteNotes] = useState('');

  const [matchForm, setMatchForm] = useState({
    city_area: 'Pune',
    target_size: 4,
    cohort_label: '',
    include_existing: true,
  });

  const notify = (msg, tone = 'sage') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    try {
      const [data, teamData] = await Promise.all([api.adminOverview(), api.adminTeam()]);
      setStats(data.stats || {});
      setVerifications(data.verifications || []);
      setGroups(data.groups || []);
      setReports(data.reports || []);
      setStudents(data.students || []);
      setCafeApps(data.cafe_applications || []);
      setTeam(teamData || { admins: [], event_managers: [], students: [], members: [], invites: [], audit_logs: [], active_admin_count: 1 });
    } catch (err) {
      notify(err.message || 'Could not load admin overview.', 'clay');
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleReview = async (item, decision) => {
    if (decision === 'rejected' && !rejectReason.trim()) {
      notify('Please include a short rejection reason for the student.', 'ochre');
      return;
    }
    setBusy(true);
    try {
      await api.reviewVerification(item.id, decision, decision === 'rejected' ? rejectReason.trim() : '');
      notify(`${item.student_name}'s ID marked ${decision}.`, decision === 'approved' ? 'sage' : 'ochre');
      setPreviewItem(null);
      setRejectReason('');
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handleRunMatching = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.runMatching(matchForm);
      notify(`Created ${res.created_count} new cross-college cohort${res.created_count === 1 ? '' : 's'}!`, 'sage');
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handleReportStatus = async (rep, status) => {
    try {
      await api.updateReport(rep.id, status, status === 'resolved' ? 'Action reviewed by admin.' : 'Dismissed after review.');
      notify(`Report marked ${status}.`, 'sage');
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    }
  };

  const handleCafeReview = async (item, decision) => {
    if (decision === 'rejected' && !cafeReviewNote.trim()) {
      notify('Please include a short note when rejecting a partner application.', 'ochre');
      return;
    }
    setBusy(true);
    try {
      await api.reviewCafeApplication(item.id, decision, cafeReviewNote.trim());
      notify(
        decision === 'approved'
          ? `${item.cafe_name} approved! Partner granted Event Manager access.`
          : `${item.cafe_name} application rejected.`,
        decision === 'approved' ? 'sage' : 'ochre'
      );
      setCafeReviewItem(null);
      setCafeReviewNote('');
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handleProvisionCafe = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.provisionCafePartner(provisionForm);
      notify(
        res.invite_pending
          ? `Invite created for ${provisionForm.contact_email}. They get Event Manager access on signup.`
          : `${provisionForm.cafe_name} provisioned as an approved Event Manager!`,
        'sage'
      );
      setProvisionOpen(false);
      setProvisionForm({ cafe_name: '', area_address: '', city: 'Pune', contact_name: '', contact_email: '', contact_phone: '', notes: '' });
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handlePromote = async (e) => {
    e.preventDefault();
    if (!promoteEmail.trim()) return;
    setBusy(true);
    try {
      const res = await api.promoteTeamMember({ email: promoteEmail.trim(), role: promoteRole, notes: promoteNotes.trim() });
      notify(
        res.status === 'invited'
          ? `Role invite saved for ${promoteEmail.trim()} (${promoteRole}).`
          : `${promoteEmail.trim()} granted ${promoteRole} access.`,
        'sage'
      );
      setPromoteEmail('');
      setPromoteNotes('');
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (member, updates) => {
    if (updates.account_status === 'suspended' && !window.confirm(`Suspend access for ${member.email}?`)) return;
    if (member.role === 'admin' && updates.role && updates.role !== 'admin') {
      if (!window.confirm(`Demote ${member.email} from Admin to ${updates.role}?`)) return;
    }
    setBusy(true);
    try {
      await api.updateTeamMemberRole(member.id, updates);
      notify(`Updated ${member.email}. Change logged in audit trail.`, 'sage');
      await loadAll();
    } catch (err) {
      notify(err.message, 'clay');
    } finally {
      setBusy(false);
    }
  };

  const navItems = [
    { key: 'overview', label: 'Overview', icon: LayoutGrid },
    { key: 'verifications', label: 'ID Queue', icon: ShieldCheck, badge: stats.pending_verifications || 0 },
    { key: 'cafes', label: 'Partners', icon: Store, badge: stats.pending_cafe_applications || 0 },
    { key: 'matching', label: 'Matching', icon: Sparkles },
    { key: 'moderation', label: 'Moderation', icon: ShieldAlert, badge: stats.open_reports || 0 },
    { key: 'team', label: 'Team & Roles', icon: UserCog },
  ];

  const pendingQueue = verifications.filter((v) => v.status === 'pending');
  const filteredMembers = (team.members || []).filter((m) => (teamFilter === 'all' ? true : m.role === teamFilter));
  const totalStudents = Math.max(1, stats.total_students ?? 1);
  const approvedPct = Math.round(((stats.approved_students ?? 0) / totalStudents) * 100);
  const pendingPct = Math.round(((stats.pending_verifications ?? 0) / totalStudents) * 100);

  return (
    <AppShell navItems={navItems} activeKey={tab} onSelect={setTab} subtitle="Admin Console">
      {toast && (
        <div className={`alert alert-${toast.tone} toast-floating`}>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* OVERVIEW */}
      {initialLoading && <DashboardSkeleton cards={4} />}
      {!initialLoading && tab === 'overview' && (
        <div key="overview" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div>
            <span className="eyebrow" style={{ color: 'var(--pink-deep)' }}>Platform overview</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>Admin Dashboard</h1>
            <p className="muted">Verify students, approve partners, launch cross-college cohorts, and keep Campus Connect safe.</p>
          </div>

          <div className="grid-4">
            <div className="card-olive">
              <div className="eyebrow" style={{ color: 'var(--olive-deep)' }}>Verified Students</div>
              <div className="stat-num" style={{ marginTop: 6 }}>{stats.approved_students ?? 0}</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>of {stats.total_students ?? 0} · {stats.unique_colleges ?? 0} colleges</div>
            </div>
            <div className="card-latte">
              <div className="eyebrow" style={{ color: 'var(--apricot-deep)' }}>Pending IDs</div>
              <div className="stat-num" style={{ marginTop: 6 }}>{stats.pending_verifications ?? 0}</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>Awaiting signed review</div>
            </div>
            <div className="card-cyan">
              <div className="eyebrow" style={{ color: 'var(--cyan-deep)' }}>Active Circles</div>
              <div className="stat-num" style={{ marginTop: 6 }}>{stats.active_match_groups ?? 0}</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{stats.active_events ?? 0} open events</div>
            </div>
            <div className="card-coral">
              <div className="eyebrow" style={{ color: 'var(--coral-deep)' }}>Open Reports</div>
              <div className="stat-num" style={{ marginTop: 6 }}>{stats.open_reports ?? 0}</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{stats.total_blocks ?? 0} active member blocks</div>
            </div>
          </div>

          {/* Visual Platform Health Bar Chart */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <span className="eyebrow">Community pulse</span>
              <h2 style={{ fontSize: 22, marginTop: 4 }}>Verification &amp; activity snapshot</h2>
            </div>
            <div className="bar-chart">
              <div className="bar-row">
                <div className="bar-meta">
                  <span style={{ fontWeight: 600 }}>Student ID verification rate</span>
                  <span className="mono muted">{stats.approved_students ?? 0}/{stats.total_students ?? 0} ({approvedPct}%)</span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${approvedPct}%`, background: 'var(--olive)' }} /></div>
              </div>
              <div className="bar-row">
                <div className="bar-meta">
                  <span style={{ fontWeight: 600 }}>Pending ID queue load</span>
                  <span className="mono muted">{stats.pending_verifications ?? 0} awaiting ({pendingPct}%)</span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.min(100, Math.max(pendingPct, 4))}%`, background: 'var(--apricot)' }} /></div>
              </div>
              <div className="bar-row">
                <div className="bar-meta">
                  <span style={{ fontWeight: 600 }}>Cross-college cohorts active</span>
                  <span className="mono muted">{stats.active_match_groups ?? 0} groups · {stats.unique_colleges ?? 0} campuses</span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.min(100, (stats.active_match_groups ?? 0) * 18)}%`, background: 'var(--cyan)' }} /></div>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: 21 }}>ID Verification Queue</h3>
                <button className="btn btn-secondary btn-sm" onClick={() => setTab('verifications')}>Open queue</button>
              </div>
              {pendingQueue.length === 0 ? (
                <p className="muted" style={{ fontSize: 14 }}>All student IDs are reviewed right now.</p>
              ) : (
                pendingQueue.slice(0, 4).map((v) => (
                  <div key={v.id} className="card-soft" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{v.student_name}</div>
                      <div className="muted" style={{ fontSize: 12.5 }}>{v.college_name}</div>
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => { setPreviewItem(v); setRejectReason(''); }}>
                      <Eye size={14} /> Review
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: 21 }}>Recent Reports</h3>
                <button className="btn btn-secondary btn-sm" onClick={() => setTab('moderation')}>Moderation</button>
              </div>
              {reports.length === 0 ? (
                <p className="muted" style={{ fontSize: 14 }}>No moderation reports logged.</p>
              ) : (
                reports.slice(0, 4).map((r) => (
                  <div key={r.id} className="card-soft" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{r.category.replace('_', ' ')} · {r.reported_name}</div>
                      <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.reason}
                      </div>
                    </div>
                    <StatusBadge status={r.status === 'open' ? 'report_open' : r.status} label={r.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ID VERIFICATION QUEUE */}
      {tab === 'verifications' && (
        <div key="verifications" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <span className="eyebrow">Private bucket review</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>ID Verification Queue</h1>
            <p className="muted">Previews load through short-lived signed URLs from <code className="mono">college-ids</code>.</p>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>College &amp; Branch</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {verifications.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>No ID verification uploads yet.</td></tr>
                ) : (
                  verifications.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{v.student_name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{v.student_email}</div>
                      </td>
                      <td>
                        <div>{v.college_name || '—'}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{v.branch_degree} {v.graduation_year ? `'${String(v.graduation_year).slice(-2)}` : ''}</div>
                      </td>
                      <td><StatusBadge status={v.status} /></td>
                      <td className="mono" style={{ fontSize: 12 }}>{new Date(v.submitted_at).toLocaleDateString('en-IN')}</td>
                      <td>
                        <button className="btn btn-primary btn-sm" onClick={() => { setPreviewItem(v); setRejectReason(v.rejection_reason || ''); }}>
                          <Eye size={14} /> Inspect ID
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

      {/* CAFE PARTNER APPROVALS */}
      {tab === 'cafes' && (
        <div key="cafes" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="eyebrow">Approval-gated hosts</span>
              <h1 style={{ fontSize: 34, marginTop: 4 }}>Partner &amp; Venue Management</h1>
              <p className="muted">Approve Event Manager requests or provision outreach-onboarded cafe partners.</p>
            </div>
            <button className="btn btn-primary" onClick={() => setProvisionOpen(true)}>
              <UserPlus size={16} /> Provision partner
            </button>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cafe &amp; Area</th>
                  <th>Contact</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {cafeApps.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>No partner applications yet.</td></tr>
                ) : (
                  cafeApps.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{a.cafe_name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{a.area_address}, {a.city}</div>
                      </td>
                      <td>
                        <div>{a.contact_name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{a.contact_email}</div>
                      </td>
                      <td><span className="badge badge-neutral">{a.source === 'admin_provisioned' ? 'Outreach' : 'Self-applied'}</span></td>
                      <td><StatusBadge status={a.status} /></td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => { setCafeReviewItem(a); setCafeReviewNote(a.review_notes || ''); }}>
                          {a.status === 'pending' ? 'Review' : 'Details'}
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

      {/* MATCHING */}
      {tab === 'matching' && (
        <div key="matching" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <span className="eyebrow">Cohort builder</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>Run Cross-College Matching</h1>
            <p className="muted">Groups verified students into balanced 4–6 person circles scoring interests, campus diversity, vibe, and blocks.</p>
          </div>

          <form className="card-cyan" onSubmit={handleRunMatching} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="grid-3">
              <div className="field">
                <label>City / area</label>
                <input className="input" value={matchForm.city_area} onChange={(e) => setMatchForm({ ...matchForm, city_area: e.target.value })} />
              </div>
              <div className="field">
                <label>Target table size</label>
                <select className="select" value={matchForm.target_size} onChange={(e) => setMatchForm({ ...matchForm, target_size: Number(e.target.value) })}>
                  <option value={4}>4 students (intimate)</option>
                  <option value={6}>6 students (lively)</option>
                </select>
              </div>
              <div className="field">
                <label>Optional cohort label</label>
                <input className="input" placeholder="e.g. Weekend Builders" value={matchForm.cohort_label} onChange={(e) => setMatchForm({ ...matchForm, cohort_label: e.target.value })} />
              </div>
            </div>

            <div className="toggle-row" style={{ background: '#fff' }}>
              <div>
                <strong style={{ fontSize: 14 }}>Include already-matched students</strong>
                <div className="muted" style={{ fontSize: 12.5 }}>Turn on for remix rounds; turn off to match only unassigned students.</div>
              </div>
              <button
                type="button"
                className={`switch ${matchForm.include_existing ? 'on' : ''}`}
                onClick={() => setMatchForm({ ...matchForm, include_existing: !matchForm.include_existing })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <span className="muted" style={{ fontSize: 13.5 }}>
                <Users size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
                {students.filter((s) => s.verification_status === 'approved' && s.onboarding_completed).length} verified, onboarded students eligible
              </span>
              <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                <Sparkles size={16} /> {busy ? 'Matching cohorts…' : 'Run matching now'}
              </button>
            </div>
          </form>

          <div className="grid-2">
            {groups.map((g) => (
              <div key={g.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="mono badge badge-espresso">{g.cohort_code}</span>
                  <span className="badge badge-sage">{g.compatibility_score}% score</span>
                </div>
                <h3 style={{ fontSize: 21 }}>{g.name}</h3>
                <div className="muted" style={{ fontSize: 13 }}>{g.cafe_suggestion} · {g.meetup_slot}</div>
                <div className="card-soft" style={{ fontSize: 13, padding: 12 }}>{g.match_reason}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-primary)' }}>
                  <strong>{g.member_count} members:</strong> {g.members.map((m) => `${m.display_name} (${m.college_name.split(' ')[0]})`).join(', ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODERATION */}
      {tab === 'moderation' && (
        <div key="moderation" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <span className="eyebrow" style={{ color: 'var(--coral-deep)' }}>Trust &amp; safety</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>Reports &amp; Moderation</h1>
            <p className="muted">Review reports and blocks submitted from match circles.</p>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Reporter → Member</th>
                  <th>Category &amp; Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>No moderation reports yet.</td></tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r.id}>
                      <td><span className={`badge ${r.action_type === 'block' ? 'badge-espresso' : 'badge-clay'}`}>{r.action_type}</span></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{r.reporter_name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>→ {r.reported_name}</div>
                      </td>
                      <td style={{ maxWidth: 320 }}>
                        <div style={{ fontWeight: 600, fontSize: 12.5, textTransform: 'capitalize' }}>{r.category.replace('_', ' ')}</div>
                        <div className="muted" style={{ fontSize: 13 }}>{r.reason}</div>
                      </td>
                      <td><StatusBadge status={r.status === 'open' ? 'report_open' : r.status} label={r.status} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {r.status !== 'resolved' && (
                            <button className="btn btn-sage btn-sm" onClick={() => handleReportStatus(r, 'resolved')}>Resolve</button>
                          )}
                          {r.status !== 'dismissed' && (
                            <button className="btn btn-secondary btn-sm" onClick={() => handleReportStatus(r, 'dismissed')}>Dismiss</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TEAM & ROLES */}
      {tab === 'team' && (
        <div key="team" className="anim-enter" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <span className="eyebrow">Authority &amp; audit</span>
            <h1 style={{ fontSize: 34, marginTop: 4 }}>User &amp; Role Management</h1>
            <p className="muted">Promote trusted partners, manage access, and review audit logs. The last active admin is protected.</p>
          </div>

          <form className="card-pink" onSubmit={handlePromote} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: 20 }}>Grant Role / Invite Partner</h3>
              <span className="badge badge-espresso">{team.active_admin_count} active admin{team.active_admin_count === 1 ? '' : 's'}</span>
            </div>
            <div className="grid-3">
              <div className="field">
                <label>Partner email *</label>
                <input className="input" type="email" required placeholder="partner@campusconnect.in" value={promoteEmail} onChange={(e) => setPromoteEmail(e.target.value)} />
              </div>
              <div className="field">
                <label>Role</label>
                <select className="select" value={promoteRole} onChange={(e) => setPromoteRole(e.target.value)}>
                  <option value="admin">Admin (full control)</option>
                  <option value="event_manager">Event Manager</option>
                </select>
              </div>
              <div className="field">
                <label>Reason / note</label>
                <input className="input" placeholder="Co-founder / ops lead" value={promoteNotes} onChange={(e) => setPromoteNotes(e.target.value)} />
              </div>
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                <UserPlus size={15} /> Grant access
              </button>
            </div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ fontSize: 22 }}>Directory ({filteredMembers.length})</h3>
              <div className="seg-tabs">
                {[
                  { key: 'all', label: `All (${team.members?.length || 0})` },
                  { key: 'admin', label: `Admins (${team.admins?.length || 0})` },
                  { key: 'event_manager', label: `Managers (${team.event_managers?.length || 0})` },
                  { key: 'student', label: `Students (${team.students?.length || 0})` },
                ].map((f) => (
                  <button key={f.key} type="button" className={`seg-tab ${teamFilter === f.key ? 'active' : ''}`} onClick={() => setTeamFilter(f.key)}>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Role</th>
                    <th>Access</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => {
                    const isSuspended = m.account_status === 'suspended';
                    const isLastAdmin = m.role === 'admin' && !isSuspended && team.active_admin_count <= 1;
                    return (
                      <tr key={m.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{m.full_name || m.display_name || 'Member'}</div>
                          <div className="muted" style={{ fontSize: 12 }}>{m.email}</div>
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ width: 160, padding: '6px 10px', fontSize: 13 }}
                            value={m.role}
                            disabled={busy || isLastAdmin}
                            onChange={(e) => handleRoleChange(m, { role: e.target.value })}
                          >
                            <option value="student">Student</option>
                            <option value="event_manager">Event Manager</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td>
                          <span className={`badge ${isSuspended ? 'badge-clay' : 'badge-sage'}`}>
                            {isSuspended ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td>
                          {isLastAdmin ? (
                            <span className="muted" style={{ fontSize: 12 }}>Last admin (protected)</span>
                          ) : (
                            <button
                              className={`btn btn-sm ${isSuspended ? 'btn-sage' : 'btn-danger'}`}
                              disabled={busy}
                              onClick={() => handleRoleChange(m, { account_status: isSuspended ? 'active' : 'suspended', reason: isSuspended ? 'Access restored by admin' : 'Access suspended by admin' })}
                            >
                              {isSuspended ? 'Restore' : 'Suspend'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {team.invites?.length > 0 && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ fontSize: 19 }}>Pending Partner Invites</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {team.invites.map((inv) => (
                  <span key={inv.id} className="badge badge-ochre">
                    {inv.email} → {inv.intended_role} ({inv.status})
                  </span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ fontSize: 22 }}>Audit Log</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Target</th>
                    <th>Details</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {(team.audit_logs || []).length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)' }}>No authority changes recorded yet.</td></tr>
                  ) : (
                    team.audit_logs.map((log) => (
                      <tr key={log.id}>
                        <td><span className="mono badge badge-neutral" style={{ fontSize: 11 }}>{log.action}</span></td>
                        <td style={{ fontSize: 12.5 }}>{log.actor_email || '—'}</td>
                        <td style={{ fontSize: 12.5 }}>{log.target_email || log.target_id || '—'}</td>
                        <td className="muted" style={{ fontSize: 12 }}>{Object.entries(log.details || {}).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'}</td>
                        <td className="mono muted" style={{ fontSize: 11.5 }}>{new Date(log.created_at).toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Cafe Review Modal */}
      <Modal
        open={Boolean(cafeReviewItem)}
        onClose={() => setCafeReviewItem(null)}
        title={cafeReviewItem?.cafe_name || 'Partner Application'}
        subtitle={cafeReviewItem ? `${cafeReviewItem.area_address}, ${cafeReviewItem.city} · ${cafeReviewItem.contact_name}` : ''}
      >
        {cafeReviewItem && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 13.5 }}>{cafeReviewItem.contact_email} {cafeReviewItem.contact_phone ? `· ${cafeReviewItem.contact_phone}` : ''}</span>
              <StatusBadge status={cafeReviewItem.status} />
            </div>
            {cafeReviewItem.notes && <div className="card-soft" style={{ fontSize: 13.5 }}>{cafeReviewItem.notes}</div>}
            <div className="field">
              <label>Review note (required if rejecting)</label>
              <input className="input" value={cafeReviewNote} onChange={(e) => setCafeReviewNote(e.target.value)} placeholder="Approved for weekend cohorts" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-danger" disabled={busy} onClick={() => handleCafeReview(cafeReviewItem, 'rejected')}>Reject</button>
              <button className="btn btn-sage" disabled={busy} onClick={() => handleCafeReview(cafeReviewItem, 'approved')}>Approve &amp; Grant Access</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Provision Partner Modal */}
      <Modal
        open={provisionOpen}
        onClose={() => setProvisionOpen(false)}
        title="Provision Event Partner"
        subtitle="Directly onboard an outreach-approved partner and grant Event Manager access."
      >
        <form onSubmit={handleProvisionCafe} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="field">
            <label>Cafe / venue name *</label>
            <input className="input" required value={provisionForm.cafe_name} onChange={(e) => setProvisionForm({ ...provisionForm, cafe_name: e.target.value })} placeholder="Subko Courtyard" />
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label>Area / address *</label>
              <input className="input" required value={provisionForm.area_address} onChange={(e) => setProvisionForm({ ...provisionForm, area_address: e.target.value })} placeholder="Kalyani Nagar" />
            </div>
            <div className="field">
              <label>Contact name *</label>
              <input className="input" required value={provisionForm.contact_name} onChange={(e) => setProvisionForm({ ...provisionForm, contact_name: e.target.value })} placeholder="Sana Mirza" />
            </div>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label>Partner email *</label>
              <input className="input" type="email" required value={provisionForm.contact_email} onChange={(e) => setProvisionForm({ ...provisionForm, contact_email: e.target.value })} placeholder="host@subko.in" />
            </div>
            <div className="field">
              <label>Phone (optional)</label>
              <input className="input" value={provisionForm.contact_phone} onChange={(e) => setProvisionForm({ ...provisionForm, contact_phone: e.target.value })} placeholder="+91 98..." />
            </div>
          </div>
          <div className="field">
            <label>Notes</label>
            <textarea className="textarea" value={provisionForm.notes} onChange={(e) => setProvisionForm({ ...provisionForm, notes: e.target.value })} placeholder="Outreach partner terms or seating window." />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setProvisionOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>Provision partner</button>
          </div>
        </form>
      </Modal>

      {/* Signed ID Preview Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.student_name || 'Student ID Preview'}
        subtitle={previewItem ? `${previewItem.college_name} · ${previewItem.branch_degree || ''}` : ''}
        width={640}
      >
        {previewItem && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {previewItem.signed_url ? (
              <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border-strong)', background: '#fff', textAlign: 'center' }}>
                <IdPreview
                  url={previewItem.signed_url}
                  storagePath={previewItem.storage_path}
                  alt={`${previewItem.student_name} college ID`}
                  maxHeight={360}
                />
              </div>
            ) : (
              <div className="alert alert-ochre">Signed preview URL unavailable for this file.</div>
            )}

            <div className="field">
              <label>Rejection reason (required only if rejecting)</label>
              <input
                className="input"
                placeholder="e.g. Name or college seal is blurry—please upload a clear daylight photo."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-danger" disabled={busy} onClick={() => handleReview(previewItem, 'rejected')}>
                <XCircle size={15} /> Reject
              </button>
              <button className="btn btn-sage" disabled={busy} onClick={() => handleReview(previewItem, 'approved')}>
                <CheckCircle2 size={15} /> Approve Student
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
