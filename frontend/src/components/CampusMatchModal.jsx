import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Check,
  Coffee,
  Compass,
  Heart,
  Music,
  Palette,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Avatar from './Avatar';

const CONFETTI_PIECES = Array.from({ length: 24 }, (_, i) => {
  const colors = ['#CA827C', '#E4BD8B', '#83C5CC', '#D795B8', '#BDBB7C'];
  const angle = (i / 24) * 360;
  const dist = 110 + (i % 4) * 32;
  return {
    id: i,
    color: colors[i % colors.length],
    tx: Math.cos((angle * Math.PI) / 180) * dist,
    ty: Math.sin((angle * Math.PI) / 180) * dist - 20,
    rot: (i * 53) % 360,
    delay: (i % 5) * 0.05,
    shape: i % 2 === 0 ? '999px' : '3px',
  };
});

function categorizeInterest(tag) {
  const t = String(tag || '').toLowerCase();
  if (t.includes('music') || t.includes('indie') || t.includes('jazz')) {
    return { category: 'Music', Icon: Music, bg: '#F2E0EA', fg: '#783B5C', border: '#D795B8' };
  }
  if (t.includes('design') || t.includes('photo') || t.includes('cinema') || t.includes('art')) {
    return { category: 'Creative', Icon: Palette, bg: '#F2DDD9', fg: '#7B3C36', border: '#CA827C' };
  }
  if (t.includes('sport') || t.includes('cricket') || t.includes('fitness') || t.includes('chess')) {
    return { category: 'Sports & Play', Icon: Trophy, bg: '#EAEACE', fg: '#4B4A21', border: '#BDBB7C' };
  }
  if (t.includes('coding') || t.includes('ai') || t.includes('startup') || t.includes('career')) {
    return { category: 'Career & Tech', Icon: Briefcase, bg: '#DCEEF0', fg: '#235960', border: '#83C5CC' };
  }
  if (t.includes('book') || t.includes('read') || t.includes('write')) {
    return { category: 'Academic & Books', Icon: BookOpen, bg: '#F7EBD8', fg: '#75501B', border: '#E4BD8B' };
  }
  return { category: 'Shared Vibe', Icon: Heart, bg: '#F2E0EA', fg: '#783B5C', border: '#D795B8' };
}

function buildMatchInsights(currentUser, peer, group) {
  const myInterests = Array.isArray(currentUser?.interests) ? currentUser.interests : [];
  const peerInterests = Array.isArray(peer?.interests) ? peer.interests : [];

  const sharedTags = myInterests.filter((t) =>
    peerInterests.some((p) => String(p).toLowerCase() === String(t).toLowerCase())
  );

  const items = [];

  sharedTags.forEach((tag) => {
    const meta = categorizeInterest(tag);
    items.push({
      key: `int-${tag}`,
      label: tag,
      category: meta.category,
      Icon: meta.Icon,
      bg: meta.bg,
      fg: meta.fg,
      border: meta.border,
    });
  });

  if (peer?.drink_preference && currentUser?.drink_preference && peer.drink_preference === currentUser.drink_preference) {
    items.push({
      key: 'drink',
      label: `Both love ${peer.drink_preference.replace('_', ' ')}`,
      category: 'Cafe Ritual',
      Icon: Coffee,
      bg: '#F7EBD8',
      fg: '#75501B',
      border: '#E4BD8B',
    });
  }

  if (peer?.conversation_style && currentUser?.conversation_style && peer.conversation_style === currentUser.conversation_style) {
    items.push({
      key: 'convo',
      label: peer.conversation_style.replace('_', ' '),
      category: 'Conversation Style',
      Icon: Sparkles,
      bg: '#DCEEF0',
      fg: '#235960',
      border: '#83C5CC',
    });
  }

  if (group?.name) {
    items.push({
      key: 'community',
      label: group.name,
      category: 'Matched Circle',
      Icon: Users,
      bg: '#EAEACE',
      fg: '#4B4A21',
      border: '#BDBB7C',
    });
  }

  if (peer?.college_name && currentUser?.college_name && peer.college_name !== currentUser.college_name) {
    items.push({
      key: 'cross-campus',
      label: `${currentUser.college_name.split(' ')[0]} × ${peer.college_name.split(' ')[0]}`,
      category: 'Cross-Campus',
      Icon: Compass,
      bg: '#F2DDD9',
      fg: '#7B3C36',
      border: '#CA827C',
    });
  }

  // Fallback if peer profile in lightweight group payload omits individual interest arrays
  if (sharedTags.length === 0 && myInterests.length > 0 && group?.match_reason) {
    const reasonLower = group.match_reason.toLowerCase();
    myInterests.forEach((tag) => {
      if (reasonLower.includes(tag.toLowerCase())) {
        const meta = categorizeInterest(tag);
        items.unshift({
          key: `reason-${tag}`,
          label: tag,
          category: meta.category,
          Icon: meta.Icon,
          bg: meta.bg,
          fg: meta.fg,
          border: meta.border,
        });
      }
    });
  }

  // Compute score from actual backend compatibility_score when available
  const score = Math.max(
    1,
    Math.min(100, Math.round(Number(peer?.compatibility_score ?? group?.compatibility_score ?? 0)))
  );

  return { score, items };
}

export default function CampusMatchModal({
  open,
  onClose,
  currentUser,
  peer,
  group,
  isConnected,
  onConnect,
  onOpenChat,
  onNextMatch,
}) {
  const [stage, setStage] = useState(1); // 1 = percentage reveal, 2 = shared interests
  const [displayScore, setDisplayScore] = useState(0);

  const insights = useMemo(
    () => (peer ? buildMatchInsights(currentUser, peer, group) : { score: 0, items: [] }),
    [currentUser, peer, group]
  );

  useEffect(() => {
    if (!open || !peer) return undefined;
    setStage(1);
    setDisplayScore(0);

    const target = insights.score;
    const start = performance.now();
    const duration = 1150;
    let rafId = null;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const stageTimer = setTimeout(() => {
      setStage(2);
    }, 3000);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(stageTimer);
    };
  }, [open, peer, insights.score]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !peer) return null;

  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (displayScore / 100) * circumference;

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 140 }}>
      <div
        className="match-reveal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Campus Match with ${peer.display_name}`}
      >
        <button
          className="btn btn-ghost btn-sm"
          onClick={onClose}
          aria-label="Close match reveal"
          style={{ position: 'absolute', top: 16, right: 16, zIndex: 5 }}
        >
          <X size={18} />
        </button>

        {stage === 1 ? (
          <div className="match-stage-1">
            {/* Subtle pastel confetti burst */}
            <div className="match-confetti" aria-hidden="true">
              {CONFETTI_PIECES.map((p) => (
                <span
                  key={p.id}
                  className="match-confetti-piece"
                  style={{
                    background: p.color,
                    borderRadius: p.shape,
                    '--tx': `${p.tx}px`,
                    '--ty': `${p.ty}px`,
                    '--rot': `${p.rot}deg`,
                    animationDelay: `${p.delay}s`,
                  }}
                />
              ))}
            </div>

            <span className="eyebrow" style={{ color: 'var(--coral-deep)', justifyContent: 'center' }}>
              <Sparkles size={13} /> Campus Match Reveal
            </span>

            {/* Avatars side-by-side */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 }}>
              <Avatar name={currentUser?.display_name || currentUser?.full_name} size={46} />
              <span className="mono" style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 700 }}>×</span>
              <Avatar name={peer.display_name} size={46} />
            </div>

            {/* Animated Circular Progress Ring */}
            <div className="match-ring-wrap">
              <svg width="196" height="196" viewBox="0 0 196 196" className="match-ring-svg">
                <circle
                  cx="98"
                  cy="98"
                  r={radius}
                  fill="none"
                  stroke="#E2DAD1"
                  strokeWidth="12"
                />
                <circle
                  cx="98"
                  cy="98"
                  r={radius}
                  fill="none"
                  stroke="url(#ccMatchGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  transform="rotate(-90 98 98)"
                  style={{ transition: 'stroke-dashoffset 0.12s linear' }}
                />
                <defs>
                  <linearGradient id="ccMatchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#CA827C" />
                    <stop offset="50%" stopColor="#D795B8" />
                    <stop offset="100%" stopColor="#83C5CC" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="match-ring-center">
                <div className="font-display" style={{ fontSize: 52, fontWeight: 600, lineHeight: 1, color: 'var(--text-primary)' }}>
                  {displayScore}%
                </div>
                <div className="mono muted" style={{ fontSize: 11, marginTop: 4, letterSpacing: '0.1em' }}>
                  WAVELENGTH
                </div>
              </div>
            </div>

            <h2 style={{ fontSize: 'clamp(24px, 3vw, 30px)', marginTop: 6 }}>
              You two are on the same wavelength!
            </h2>
            <p className="muted" style={{ fontSize: 14.5, marginTop: 8 }}>
              With <strong>{peer.display_name}</strong> · {peer.college_name}
            </p>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: 18 }}
              onClick={() => setStage(2)}
            >
              See what you share →
            </button>
          </div>
        ) : (
          <div className="match-stage-2">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 8 }}>
              <span className="badge badge-cyan mono" style={{ fontWeight: 700 }}>
                {insights.score}% MATCH
              </span>
              <span className="badge badge-terracotta">
                {peer.college_name}
              </span>
            </div>

            <h2 style={{ fontSize: 'clamp(26px, 3vw, 32px)', textAlign: 'center' }}>
              What got you on the same page?
            </h2>
            <p className="muted" style={{ fontSize: 14, textAlign: 'center', marginTop: 6 }}>
              Real overlap from your profiles &amp; matched circle with <strong>{peer.display_name}</strong>
            </p>

            {/* Staggered Shared Interest Reveal */}
            <div className="match-items-grid">
              {insights.items.map((item, idx) => {
                const Icon = item.Icon;
                return (
                  <div
                    key={item.key}
                    className="match-item-chip"
                    style={{
                      background: item.bg,
                      color: item.fg,
                      borderColor: item.border,
                      animationDelay: `${idx * 0.14}s`,
                    }}
                  >
                    <Icon size={16} />
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.78 }}>
                        {item.category}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, textTransform: 'capitalize' }}>
                        {item.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {group?.match_reason && (
              <div className="card-soft" style={{ marginTop: 18, fontSize: 13.5, textAlign: 'left' }}>
                <div className="eyebrow" style={{ fontSize: 10, marginBottom: 3 }}>Why you matched</div>
                {group.match_reason}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 22 }}>
              <button
                className={`btn ${isConnected ? 'btn-sage' : 'btn-primary'}`}
                onClick={() => onConnect?.(peer)}
              >
                {isConnected ? <><Check size={15} /> Connected</> : <><UserPlus size={15} /> Connect with {peer.display_name.split(' ')[0]}</>}
              </button>
              <button className="btn btn-secondary" onClick={() => { onClose?.(); onOpenChat?.(); }}>
                Open Circle Chat
              </button>
              {onNextMatch && (
                <button className="btn btn-ghost" onClick={onNextMatch}>
                  Next match →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
