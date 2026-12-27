import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QrPass({ code, size = 108 }) {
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
      color: { dark: '#2B1E17', light: '#FFFDF9' },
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
      className="card-soft"
      style={{
        padding: '10px 12px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="muted" style={{ fontSize: 12 }}>Cafe check-in pass</span>
        <span className="mono badge badge-espresso" style={{ alignSelf: 'flex-start' }}>{code}</span>
        <span className="muted" style={{ fontSize: 11.5 }}>Show QR or code at the cafe table</span>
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
            borderRadius: 10,
            border: '1px solid var(--border-strong)',
            background: '#fffdf9',
            flexShrink: 0,
          }}
        />
      )}
    </div>
  );
}
