import React from 'react';
import { ExternalLink, FileText } from 'lucide-react';

function isPdfUrl(url) {
  if (!url) return false;
  const pathPart = String(url).split('?')[0].split('#')[0].toLowerCase();
  return pathPart.endsWith('.pdf');
}

export default function IdPreview({ url, alt = 'College ID preview', maxHeight = 360, compact = false, storagePath = '' }) {
  if (!url) return null;

  const isPdf = isPdfUrl(url) || isPdfUrl(storagePath);

  if (isPdf) {
    return (
      <div
        style={{
          borderRadius: 14,
          overflow: 'hidden',
          border: '1px solid var(--border-strong)',
          background: '#fff',
          width: compact ? 240 : '100%',
        }}
      >
        {!compact && (
          <iframe
            src={url}
            title={alt}
            style={{ width: '100%', height: maxHeight, border: 'none', display: 'block' }}
          />
        )}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            background: 'var(--bg-latte-soft)',
            borderTop: compact ? 'none' : '1px solid var(--border)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
            <FileText size={15} color="var(--terracotta)" /> PDF ID Card
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            Open PDF <ExternalLink size={13} />
          </a>
        </div>
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      style={
        compact
          ? {
              width: 220,
              height: 136,
              objectFit: 'cover',
              borderRadius: 12,
              border: '1px solid var(--border-strong)',
              background: '#fff',
            }
          : {
              width: '100%',
              maxHeight,
              objectFit: 'contain',
              display: 'block',
            }
      }
    />
  );
}
