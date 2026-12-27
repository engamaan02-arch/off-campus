import React from 'react';

const TONES = [
  { bg: '#F7ECEA', fg: '#8B4A41' }, // Dusty Coral
  { bg: '#FCF4E8', fg: '#8D6528' }, // Soft Apricot
  { bg: '#E9F6F7', fg: '#2F676E' }, // Pastel Cyan
  { bg: '#F9EEF3', fg: '#844365' }, // Dusty Pink
  { bg: '#F3F3E4', fg: '#545329' }, // Muted Olive
];

export default function Avatar({ name = '?', size = 38, style = {} }) {
  const initials =
    String(name || '?')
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
        fontSize: Math.max(11, Math.round(size * 0.36)),
        background: tone.bg,
        color: tone.fg,
        ...style,
      }}
      title={name}
    >
      {initials}
    </div>
  );
}
