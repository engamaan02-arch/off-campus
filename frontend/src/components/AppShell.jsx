import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import StatusBadge from './StatusBadge';

export default function AppShell({ navItems = [], activeKey, onSelect, children, subtitle }) {
  const { user, signOut, backendMode } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNav = (item) => {
    if (item.to) navigate(item.to);
    else onSelect?.(item.key);
    setDrawerOpen(false);
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const roleLabel =
    user?.role === 'admin'
      ? 'Admin Console'
      : user?.role === 'event_manager'
        ? 'Event Manager'
        : 'Student Space';

  const roleBadgeTone =
    user?.role === 'admin'
      ? { bg: 'var(--pink-soft)', color: 'var(--pink-deep)' }
      : user?.role === 'event_manager'
        ? { bg: 'var(--apricot-soft)', color: 'var(--apricot-deep)' }
        : { bg: 'var(--cyan-soft)', color: 'var(--cyan-deep)' };

  return (
    <div className="app-shell">
      <div className="mobile-topbar">
        <button
          className="brand-mark"
          style={{ padding: 0, background: 'none', border: 'none', cursor: 'pointer' }}
          onClick={() => navigate('/')}
        >
          <div className="brand-logo">
            <span className="brand-logo-dots" />
          </div>
          <span className="brand-name" style={{ fontSize: 17 }}>Campus Connect</span>
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setDrawerOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {drawerOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />

      <aside className={`nav-rail ${drawerOpen ? 'open' : ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            className="brand-mark"
            style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
            onClick={() => navigate('/')}
          >
            <div className="brand-logo">
              <span className="brand-logo-dots" />
            </div>
            <div>
              <div className="brand-name" style={{ lineHeight: 1.05 }}>Campus Connect</div>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginTop: 4,
                  padding: '2px 7px',
                  borderRadius: 999,
                  display: 'inline-block',
                  background: roleBadgeTone.bg,
                  color: roleBadgeTone.color,
                }}
              >
                {subtitle || roleLabel}
              </div>
            </div>
          </button>
        </div>

        <nav className="rail-nav">
          <div className="rail-section-label">Navigate</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeKey;
            return (
              <button
                key={item.key}
                className={`rail-link ${isActive ? 'active' : ''}`}
                onClick={() => handleNav(item)}
              >
                {Icon && <Icon size={17} strokeWidth={isActive ? 2.1 : 1.75} />}
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className="badge"
                    style={{
                      padding: '2px 8px',
                      fontSize: 11,
                      background: isActive ? '#FFFFFF' : 'var(--coral-soft)',
                      color: 'var(--coral-deep)',
                      border: isActive ? '1px solid #ecd6d2' : 'none',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="rail-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 12, background: 'var(--bg-subtle)' }}>
            <Avatar name={user?.display_name || user?.full_name || user?.email} size={36} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user?.display_name || user?.full_name || 'Member'}
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user?.college_name || user?.email}
              </div>
            </div>
          </div>

          {user?.role === 'student' && (
            <div style={{ paddingLeft: 4 }}>
              <StatusBadge status={user?.verification_status || 'unverified'} />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Compass size={11} />
              {backendMode === 'supabase' ? 'LIVE' : 'LOCAL DEMO'}
            </span>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout} title="Sign out">
              <LogOut size={14} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">{children}</main>
    </div>
  );
}
