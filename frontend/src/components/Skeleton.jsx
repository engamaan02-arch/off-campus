import React from 'react';

export function SkeletonBlock({ height = 14, width = '100%', radius = 10, style = {} }) {
  return (
    <div
      className="skeleton-shimmer"
      style={{ height, width, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  );
}

export function DashboardSkeleton({ cards = 3 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }} aria-busy="true" aria-label="Loading content">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <SkeletonBlock height={11} width={120} radius={999} />
        <SkeletonBlock height={34} width="46%" radius={12} />
        <SkeletonBlock height={15} width="34%" radius={8} />
      </div>

      <div className={cards === 4 ? 'grid-4' : 'grid-3'}>
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <SkeletonBlock height={11} width="42%" radius={999} />
            <SkeletonBlock height={32} width="35%" radius={10} />
            <SkeletonBlock height={13} width="78%" radius={8} />
          </div>
        ))}
      </div>

      <div className="grid-2">
        {[0, 1].map((i) => (
          <div key={i} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <SkeletonBlock height={20} width="48%" radius={9} />
              <SkeletonBlock height={26} width={86} radius={999} />
            </div>
            <SkeletonBlock height={54} width="100%" radius={12} />
            <SkeletonBlock height={54} width="100%" radius={12} />
            <SkeletonBlock height={14} width="60%" radius={8} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AppBootSkeleton() {
  return (
    <div className="app-shell" aria-busy="true" aria-label="Loading Campus Connect">
      <aside className="nav-rail" style={{ gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px' }}>
          <SkeletonBlock height={36} width={36} radius={12} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <SkeletonBlock height={15} width="75%" radius={7} />
            <SkeletonBlock height={10} width="50%" radius={6} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonBlock key={i} height={38} width="100%" radius={10} />
          ))}
        </div>
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 6px 0', borderTop: '1px solid var(--border-color)' }}>
          <SkeletonBlock height={36} width={36} radius={999} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <SkeletonBlock height={12} width="70%" radius={6} />
            <SkeletonBlock height={10} width="52%" radius={6} />
          </div>
        </div>
      </aside>
      <main className="app-main">
        <DashboardSkeleton cards={3} />
      </main>
    </div>
  );
}
