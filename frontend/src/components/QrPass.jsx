import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QrPass({ code, size = 104 }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!code) {
      setDataUrl('');
      return undefined;
    }
    QRCode.toDataURL(code, {
      width: size * 2,
      margin: 1,
      color: { dark: '#292827', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [code, size]);

  if (!code) return null;

  return (
    <div
      className="card-cyan"
      style={{
        padding: '12px 14px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--cyan-deep)' }}>
          Cafe Check-In Pass
        </span>
        <span className="mono badge badge-espresso" style={{ alignSelf: 'flex-start' }}>{code}</span>
        <span className="muted" style={{ fontSize: 12 }}>Show QR or code when you arrive</span>
      </div>
      {dataUrl && (
        <img
          src={dataUrl}
          alt={`Check-in QR code for ${code}`}
          width={size}
          height={size}
          style={{
            width: size,
            height: size,
            borderRadius: 12,
            border: '1px solid var(--border-color)',
            background: '#fff',
            flexShrink: 0,
            padding: 4,
          }}
        />
      )}
    </div>
  );
}
