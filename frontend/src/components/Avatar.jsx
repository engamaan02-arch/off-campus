import React from 'react';

const TONES = [
  { bg: '#EDE3D4', fg: '#2B1E17' },
  { bg: '#F5E5DE', fg: '#8C3F23' },
  { bg: '#E6EFE6', fg: '#365039' },
  { bg: '#F8EEDB', fg: '#7A5110' },
  { bg: '#E6E1DA', fg: '#3D2B22' },
];

export default function Avatar({ name = '?', size = 38 }) {
  const initials = String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';
  let sum = 0;
  for (let i = 0; i < String(name).length; i += 1) sum += String(name).charCodeAt(i);
  const tone = TONES[sum % TONES.length];

  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.36)),
        background: tone.bg,
        color: tone.fg,
      }}
      title={name}
    >
      {initials}
    </div>
  );
}
