import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Coffee,
  Plus,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  BUDGET_OPTIONS,
  CAFE_VIBE_OPTIONS,
  CONVERSATION_STYLES,
  DEGREE_BRANCH_OPTIONS,
  DRINK_OPTIONS,
  ENERGY_TIMINGS,
  GENDER_OPTIONS,
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  MATCH_MIX_OPTIONS,
  SOCIAL_SCALE_LABELS,
  formatGroupSize,
  formatMultiPref,
  labelFor,
} from '../lib/constants';
import Avatar from '../components/Avatar';
import CollegeSelect from '../components/CollegeSelect';
import MultiPrefChips from '../components/MultiPrefChips';
import { usePlaneTransition } from '../components/PlaneTransition';
import SearchableSelect from '../components/SearchableSelect';
import StatusBadge from '../components/StatusBadge';

const STEPS = [
  { id: 1, title: 'Basic & ID', desc: 'Campus identity & verification' },
  { id: 2, title: 'Vibe & Gender', desc: 'Comfort & social rhythm' },
  { id: 3, title: 'Interests & Cafe', desc: 'Hobbies & table preferences' },
  { id: 4, title: 'Preview', desc: 'Review your member card' },
];

export default function OnboardingWizard() {
  const { user, setUser, refreshMe } = useAuth();
  const { flyTo } = usePlaneTransition();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [customTag, setCustomTag] = useState('');
  const [idFile, setIdFile] = useState(null);
  const [idUploadNote, setIdUploadNote] = useState('');

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    display_name: user?.display_name || '',
    college_name: user?.college_name || '',
    branch_degree: user?.branch_degree || '',
    graduation_year: user?.graduation_year || 2027,
    city_area: user?.city_area || 'Pune',
    bio: user?.bio || '',

    gender: user?.gender || 'prefer_not_to_say',
    preferred_match_mix: user?.preferred_match_mix || 'open_to_all',
    languages: user?.languages?.length ? user.languages : ['English'],
    social_scale: user?.social_scale || 3,
    conversation_style: user?.conversation_style || 'deep_talks',
    energy_timing: user?.energy_timing || 'evening_chai',

    interests: user?.interests?.length ? user.interests : ['coding/AI', 'music/indie'],
    drink_preference: user?.drink_preference || 'coffee',
    budget_band: user?.budget_band || '300-500',
    cafe_vibe: user?.cafe_vibe || 'quiet_corner',
    preferred_group_size: user?.preferred_group_size ?? 4,
    cross_college_diversity: user?.cross_college_diversity !== false,
  });

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const toggleItem = (key, val) => {
    setForm((prev) => {
      const list = prev[key] || [];
      return {
        ...prev,
        [key]: list.includes(val) ? list.filter((i) => i !== val) : [...list, val],
      };
    });
  };

  const addCustomInterest = () => {
    const clean = customTag.trim();
    if (!clean) return;
    if (!form.interests.includes(clean)) {
      set('interests', [...form.interests, clean]);
    }
    setCustomTag('');
  };

  const validateStep = () => {
    setError('');
    if (step === 1) {
      if (!form.full_name.trim() || !form.college_name.trim() || !form.branch_degree.trim()) {
        setError('Please fill in your full name, college name, and branch/degree to continue.');
        return false;
      }
    }
    if (step === 3 && form.interests.length === 0) {
      setError('Pick at least one interest so we can match your table well.');
      return false;
    }
    return true;
  };

  const next = () => {
    if (!validateStep()) return;
    setStep((s) => Math.min(4, s + 1));
  };

  const finish = async () => {
    setError('');
    setSaving(true);
    try {
      const res = await api.updateProfile({
        ...form,
        graduation_year: Number(form.graduation_year) || 2027,
        social_scale: Number(form.social_scale) || 3,
        preferred_group_size:
          Number(form.preferred_group_size) === 6
            ? 6
            : Number(form.preferred_group_size) === 0
              ? 0
              : 4,
        onboarding_completed: true,
      });
      setUser(res.user);

      if (idFile) {
        const fd = new FormData();
        fd.append('file', idFile);
        fd.append('college_name', form.college_name);
        const up = await api.uploadCollegeId(fd);
        setUser(up.user);
      }
      await refreshMe();
      const firstName = (form.display_name || form.full_name || '').trim().split(/\s+/)[0];
      flyTo('/student', {
        fromLabel: 'PROFILE',
        toLabel: 'CAMPUS',
        eyebrow: 'Profile complete · You are in',
        title: firstName ? `Welcome inside, ${firstName}` : 'Welcome to Campus Connect',
        subtitle: 'Opening your digital campus, events & match circles…',
      });
    } catch (err) {
      setError(err.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '28px 20px 56px' }}>
      <div style={{ maxWidth: 1160, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div className="brand-mark" style={{ padding: 0 }}>
            <div className="brand-logo"><span className="brand-logo-dots" /></div>
            <div>
              <div className="brand-name" style={{ fontSize: 18 }}>Campus Connect</div>
              <div style={{ fontSize: 11.5, color: 'var(--slate)' }}>Member Onboarding</div>
            </div>
          </div>
          {user?.onboarding_completed && (
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/student')}>
              Back to dashboard
            </button>
          )}
        </div>

        {/* Stepper */}
        <div className="grid-4" style={{ gap: 10, marginBottom: 22 }}>
          {STEPS.map((s) => {
            const done = step > s.id;
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => (s.id <= step ? setStep(s.id) : null)}
                className="card"
                style={{
                  padding: '12px 14px',
                  textAlign: 'left',
                  cursor: s.id <= step ? 'pointer' : 'default',
                  borderColor: active ? 'var(--espresso)' : done ? 'var(--sage)' : 'var(--border)',
                  background: active ? 'var(--espresso)' : done ? 'var(--sage-soft)' : 'var(--bg-surface)',
                  color: active ? '#fdf9f3' : 'var(--ink)',
                }}
              >
                <div className="mono" style={{ fontSize: 10.5, opacity: active ? 0.78 : 0.65 }}>
                  STEP 0{s.id} {done ? '✓' : ''}
                </div>
                <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 2 }}>{s.title}</div>
                <div style={{ fontSize: 11.5, opacity: active ? 0.78 : 0.7 }}>{s.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="card" style={{ padding: 'clamp(22px, 4vw, 34px)', boxShadow: 'var(--shadow-sm)' }}>
          {error && (
            <div className="alert alert-clay" style={{ marginBottom: 18 }}>
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Basic & ID */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <span className="eyebrow">Step 1 of 4</span>
                <h2 style={{ fontSize: 30, marginTop: 4 }}>Tell us who you are on campus.</h2>
                <p className="muted" style={{ marginTop: 4 }}>
                  We use your college only to keep groups diverse and verify student status.
                </p>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Full name *</label>
                  <input className="input" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="Ananya Kulkarni" />
                </div>
                <div className="field">
                  <label>Display name (shown in chat)</label>
                  <input className="input" value={form.display_name} onChange={(e) => set('display_name', e.target.value)} placeholder="Ananya" />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>College / University *</label>
                  <CollegeSelect
                    value={form.college_name}
                    onChange={(val) => set('college_name', val)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Branch / degree *</label>
                  <SearchableSelect
                    options={DEGREE_BRANCH_OPTIONS}
                    value={form.branch_degree}
                    onChange={(val) => set('branch_degree', val)}
                    placeholder="Search your branch or degree…"
                    searchPlaceholder="Type B.Tech, CSE, AI, BBA, Design, MBBS, LLB…"
                    otherLabel="Other (Enter branch / degree manually)"
                    customPlaceholder="Type your exact branch or degree"
                    required
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Graduation year</label>
                  <select className="select" value={form.graduation_year} onChange={(e) => set('graduation_year', e.target.value)}>
                    {[2025, 2026, 2027, 2028, 2029, 2030].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>City / area</label>
                  <input className="input" value={form.city_area} onChange={(e) => set('city_area', e.target.value)} placeholder="Pune · Shivajinagar" />
                </div>
              </div>

              <div className="field">
                <label>One-line intro (optional)</label>
                <input className="input" value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="Building small tools by night, hunting quiet matcha corners on weekends." />
              </div>

              <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShieldCheck size={18} color="var(--sage)" />
                    <strong style={{ fontSize: 14.5 }}>Upload College ID (private storage)</strong>
                  </div>
                  <StatusBadge status={user?.verification_status || 'unverified'} />
                </div>
                <p className="muted" style={{ fontSize: 13 }}>
                  Stored privately in the <code className="mono">college-ids</code> vault. You can upload now or right from your dashboard—matching &amp; RSVPs unlock once an admin approves it.
                </p>
                <label
                  style={{
                    border: '1.5px dashed var(--border-strong)',
                    borderRadius: 12,
                    padding: '16px 18px',
                    background: 'var(--bg-surface)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <UploadCloud size={22} color="var(--terracotta)" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {idFile ? idFile.name : 'Choose college ID photo or PDF (PNG, JPG, WebP, PDF)'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--slate)' }}>
                      {idUploadNote || 'Max 8 MB · Only visible to verification admins via signed URLs'}
                    </div>
                  </div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setIdFile(f);
                        setIdUploadNote(`${Math.round(f.size / 1024)} KB ready to submit on final step`);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 2: Vibe & Gender */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <span className="eyebrow">Step 2 of 4</span>
                <h2 style={{ fontSize: 30, marginTop: 4 }}>Set your comfort &amp; social vibe.</h2>
                <p className="muted" style={{ marginTop: 4 }}>
                  These signals help us balance quieter thinkers and lively conversationalists at every table.
                </p>
              </div>

              <div className="field">
                <label>Gender</label>
                <div className="chip-group">
                  {GENDER_OPTIONS.map((g) => (
                    <button
                      type="button"
                      key={g.value}
                      className={`chip ${form.gender === g.value ? 'selected' : ''}`}
                      onClick={() => set('gender', g.value)}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Preferred match gender / mix (optional)</label>
                <div className="grid-3" style={{ gap: 10 }}>
                  {MATCH_MIX_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => set('preferred_match_mix', opt.value)}
                      className="card-soft"
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: 14,
                        borderColor: form.preferred_match_mix === opt.value ? 'var(--espresso)' : 'var(--border)',
                        background: form.preferred_match_mix === opt.value ? 'var(--espresso)' : 'var(--bg-latte-soft)',
                        color: form.preferred_match_mix === opt.value ? '#fdf9f3' : 'var(--ink)',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{opt.label}</div>
                      <div style={{ fontSize: 12, marginTop: 4, opacity: 0.78 }}>{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Languages spoken</label>
                <div className="chip-group">
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <button
                      type="button"
                      key={lang}
                      className={`chip ${form.languages.includes(lang) ? 'selected' : ''}`}
                      onClick={() => toggleItem('languages', lang)}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-soft">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14 }}>Introvert ↔ Extrovert scale</strong>
                  <span className="badge badge-terracotta">
                    {form.social_scale}/5 · {SOCIAL_SCALE_LABELS[form.social_scale]}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={form.social_scale}
                  onChange={(e) => set('social_scale', Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--terracotta)' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--slate)', marginTop: 4 }}>
                  <span>1 · Quiet observer</span>
                  <span>3 · Ambivert</span>
                  <span>5 · Extrovert</span>
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Conversation style</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {CONVERSATION_STYLES.map((cs) => (
                      <button
                        type="button"
                        key={cs.value}
                        onClick={() => set('conversation_style', cs.value)}
                        className="card-soft"
                        style={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: 12,
                          borderColor: form.conversation_style === cs.value ? 'var(--espresso)' : 'var(--border)',
                          background: form.conversation_style === cs.value ? 'var(--bg-latte)' : 'var(--bg-surface)',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{cs.label}</div>
                        <div style={{ fontSize: 12, color: 'var(--slate)' }}>{cs.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label>Energy timing</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {ENERGY_TIMINGS.map((et) => (
                      <button
                        type="button"
                        key={et.value}
                        onClick={() => set('energy_timing', et.value)}
                        className="card-soft"
                        style={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: 12,
                          borderColor: form.energy_timing === et.value ? 'var(--espresso)' : 'var(--border)',
                          background: form.energy_timing === et.value ? 'var(--bg-latte)' : 'var(--bg-surface)',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{et.label}</div>
                        <div style={{ fontSize: 12, color: 'var(--slate)' }}>{et.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Interests & Cafe */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <span className="eyebrow">Step 3 of 4</span>
                <h2 style={{ fontSize: 30, marginTop: 4 }}>What keeps the table talking?</h2>
                <p className="muted" style={{ marginTop: 4 }}>
                  Pick interests and add custom tags so our matching engine finds genuine overlap.
                </p>
              </div>

              <div className="field">
                <label>Hobbies &amp; interests</label>
                <div className="chip-group">
                  {Array.from(new Set([...INTEREST_OPTIONS, ...form.interests])).map((tag) => {
                    const selected = form.interests.includes(tag);
                    return (
                      <button
                        type="button"
                        key={tag}
                        className={`chip ${selected ? 'selected' : ''}`}
                        onClick={() => toggleItem('interests', tag)}
                      >
                        <span>{tag}</span>
                        {selected && !INTEREST_OPTIONS.includes(tag) && <X size={13} />}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <input
                    className="input"
                    placeholder="Add custom tag (e.g. pottery, Formula 1, jazz)"
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomInterest();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addCustomInterest}>
                    <Plus size={15} /> Add
                  </button>
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Drink preference <span className="muted" style={{ fontWeight: 400 }}>(multi-select)</span></label>
                  <MultiPrefChips
                    options={DRINK_OPTIONS}
                    value={form.drink_preference}
                    onChange={(val) => set('drink_preference', val)}
                    customPlaceholder="Add custom drink (e.g. Hot chocolate, Mocktail)"
                    otherLabel="Other"
                  />
                </div>

                <div className="field">
                  <label>Budget band (per meetup) <span className="muted" style={{ fontWeight: 400 }}>(multi-select)</span></label>
                  <MultiPrefChips
                    options={BUDGET_OPTIONS}
                    value={form.budget_band}
                    onChange={(val) => set('budget_band', val)}
                    customPlaceholder="Add custom budget (e.g. ₹100–₹200, Any budget)"
                    otherLabel="Other"
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Cafe atmosphere</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {CAFE_VIBE_OPTIONS.map((v) => (
                      <button
                        type="button"
                        key={v.value}
                        onClick={() => set('cafe_vibe', v.value)}
                        className="card-soft"
                        style={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: 12,
                          borderColor: form.cafe_vibe === v.value ? 'var(--espresso)' : 'var(--border)',
                          background: form.cafe_vibe === v.value ? 'var(--bg-latte)' : 'var(--bg-surface)',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{v.label}</div>
                        <div style={{ fontSize: 12, color: 'var(--slate)' }}>{v.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label>Preferred table size</label>
                  <div className="grid-3" style={{ gap: 10 }}>
                    {[
                      { value: 4, head: '4', sub: 'Intimate corner' },
                      { value: 6, head: '6', sub: 'Lively circle' },
                      { value: 0, head: 'Any', sub: 'Any size works' },
                    ].map((opt) => (
                      <button
                        type="button"
                        key={opt.value}
                        onClick={() => set('preferred_group_size', opt.value)}
                        className="card-soft"
                        style={{
                          textAlign: 'center',
                          cursor: 'pointer',
                          padding: '16px 10px',
                          borderColor: Number(form.preferred_group_size) === opt.value ? 'var(--espresso)' : 'var(--border)',
                          background: Number(form.preferred_group_size) === opt.value ? 'var(--espresso)' : 'var(--bg-surface)',
                          color: Number(form.preferred_group_size) === opt.value ? '#fdf9f3' : 'var(--ink)',
                        }}
                      >
                        <div className="font-display" style={{ fontSize: 26, color: 'inherit' }}>{opt.head}</div>
                        <div style={{ fontSize: 11.5, opacity: 0.8 }}>{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="toggle-row">
                <div>
                  <strong style={{ fontSize: 14.5 }}>Cross-college diversity boost</strong>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Prioritize seating me with students from other Pune colleges.
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Toggle cross-college diversity"
                  className={`switch ${form.cross_college_diversity ? 'on' : ''}`}
                  onClick={() => set('cross_college_diversity', !form.cross_college_diversity)}
                />
              </div>
            </div>
          )}

          {/* STEP 4: Preview */}
          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <span className="eyebrow">Step 4 of 4</span>
                <h2 style={{ fontSize: 30, marginTop: 4 }}>Your OffCampus member card.</h2>
                <p className="muted" style={{ marginTop: 4 }}>
                  Look good? You can edit any preference later even while your ID is under review.
                </p>
              </div>

              <div className="card-latte" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <Avatar name={form.display_name || form.full_name} size={58} />
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <h3 style={{ fontSize: 24 }}>{form.display_name || form.full_name}</h3>
                    <div className="muted" style={{ fontSize: 13.5 }}>
                      {form.college_name} · {form.branch_degree} &apos;{String(form.graduation_year).slice(-2)}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--cocoa)', marginTop: 2 }}>{form.city_area}</div>
                  </div>
                  <StatusBadge status={idFile ? 'pending' : user?.verification_status || 'unverified'} />
                </div>

                {form.bio && <p style={{ fontSize: 14.5, color: 'var(--cocoa)' }}>&ldquo;{form.bio}&rdquo;</p>}

                <div className="chip-group">
                  {form.interests.map((tag) => (
                    <span key={tag} className="badge badge-espresso">{tag}</span>
                  ))}
                </div>

                <div className="grid-3" style={{ gap: 10 }}>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Social Rhythm</div>
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 3 }}>
                      {labelFor(CONVERSATION_STYLES, form.conversation_style)}
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>{SOCIAL_SCALE_LABELS[form.social_scale]}</div>
                  </div>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Cafe Order</div>
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 3 }}>
                      {formatMultiPref(DRINK_OPTIONS, form.drink_preference)} · {formatMultiPref(BUDGET_OPTIONS, form.budget_band)}
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>{labelFor(CAFE_VIBE_OPTIONS, form.cafe_vibe)}</div>
                  </div>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Table Preference</div>
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 3 }}>
                      {formatGroupSize(form.preferred_group_size)} · {labelFor(ENERGY_TIMINGS, form.energy_timing)}
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {form.cross_college_diversity ? 'Cross-college diversity ON' : 'Diversity optional'}
                    </div>
                  </div>
                </div>
              </div>

              {idFile ? (
                <div className="alert alert-sage">
                  <CheckCircle2 size={18} />
                  <span>College ID <strong>{idFile.name}</strong> will be uploaded to the private vault and queued for admin review.</span>
                </div>
              ) : user?.verification_status === 'approved' ? (
                <div className="alert alert-sage">
                  <Sparkles size={18} />
                  <span>Your student ID is already verified. Head straight in to RSVP and chat!</span>
                </div>
              ) : (
                <div className="alert alert-ochre">
                  <Coffee size={18} />
                  <span>No ID attached yet. You can explore events right away and upload your ID from the dashboard to unlock matching &amp; RSVPs.</span>
                </div>
              )}
            </div>
          )}

          {/* Footer actions */}
          <div className="divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={step === 1 || saving}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ArrowLeft size={16} /> Back
            </button>

            {step < 4 ? (
              <button type="button" className="btn btn-primary" onClick={next}>
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" disabled={saving} onClick={finish}>
                {saving ? 'Saving your seat…' : 'Save & Enter Dashboard'} <CheckCircle2 size={17} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
