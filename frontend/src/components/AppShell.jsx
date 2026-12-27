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
        : 'Student Member';

  return (
    <div className="app-shell">
      <div className="mobile-topbar">
        <div className="brand-mark" style={{ padding: 0 }}>
          <div className="brand-logo">O</div>
          <span className="brand-name" style={{ fontSize: 18 }}>OffCampus</span>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setDrawerOpen((v) => !v)} aria-label="Toggle menu">
          {drawerOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`} onClick={() => setDrawerOpen(false)} />

      <aside className={`nav-rail ${drawerOpen ? 'open' : ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button
            className="brand-mark"
            style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
            onClick={() => navigate('/')}
          >
            <div className="brand-logo">O</div>
            <div>
              <div className="brand-name" style={{ lineHeight: 1 }}>OffCampus</div>
              <div style={{ fontSize: 11, color: 'var(--slate)', marginTop: 2 }}>{subtitle || roleLabel}</div>
            </div>
          </button>
        </div>

        <nav className="rail-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeKey;
            return (
              <button
                key={item.key}
                className={`rail-link ${isActive ? 'active' : ''}`}
                onClick={() => handleNav(item)}
              >
                {Icon && <Icon size={17} />}
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className="badge"
                    style={{
                      padding: '2px 7px',
                      fontSize: 11,
                      background: isActive ? 'rgba(255,255,255,0.2)' : 'var(--terracotta-soft)',
                      color: isActive ? '#fff' : 'var(--terracotta)',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 6px' }}>
            <Avatar name={user?.display_name || user?.full_name || user?.email} size={36} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--espresso)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.display_name || user?.full_name || 'Member'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--slate)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.college_name || user?.email}
              </div>
            </div>
          </div>

          {user?.role === 'student' && (
            <div style={{ paddingLeft: 6 }}>
              <StatusBadge status={user?.verification_status || 'unverified'} />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <span className="mono" style={{ fontSize: 10.5, color: 'var(--slate-light)' }}>
              <Compass size={11} style={{ verticalAlign: -1, marginRight: 4 }} />
              {backendMode === 'supabase' ? 'SUPABASE' : 'LOCAL DEMO'}
            </span>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout} title="Sign out">
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">{children}</main>
    </div>
  );
}
