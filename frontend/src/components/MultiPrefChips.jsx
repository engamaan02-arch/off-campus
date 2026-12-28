import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { parseMultiPref } from '../lib/constants';

export default function MultiPrefChips({
  options = [],
  value = '',
  onChange,
  customPlaceholder = 'Type a custom option…',
  otherLabel = 'Other',
}) {
  const selected = parseMultiPref(value);
  const presetValues = options.map((o) => o.value);
  const customSelected = selected.filter((v) => !presetValues.includes(v));
  const [showCustom, setShowCustom] = useState(customSelected.length > 0);
  const [customDraft, setCustomDraft] = useState('');

  const commit = (nextList) => {
    const clean = Array.from(new Set(nextList.map((v) => v.trim()).filter(Boolean)));
    onChange?.(clean.join(', '));
  };

  const toggle = (val) => {
    if (selected.includes(val)) {
      commit(selected.filter((item) => item !== val));
    } else {
      commit([...selected, val]);
    }
  };

  const addCustom = () => {
    const clean = customDraft.trim().replace(/,/g, ' ');
    if (!clean) return;
    if (!selected.some((v) => v.toLowerCase() === clean.toLowerCase())) {
      commit([...selected, clean]);
    }
    setCustomDraft('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="chip-group">
        {options.map((opt) => {
          const isSelected = selected.includes(opt.value);
          return (
            <button
              type="button"
              key={opt.value}
              className={`chip ${isSelected ? 'selected' : ''}`}
              onClick={() => toggle(opt.value)}
            >
              {opt.label}
            </button>
          );
        })}

        {customSelected.map((tag) => (
          <button
            type="button"
            key={tag}
            className="chip selected"
            onClick={() => toggle(tag)}
            title="Click to remove"
          >
            <span>{tag}</span>
            <X size={13} />
          </button>
        ))}

        <button
          type="button"
          className={`chip ${showCustom ? 'selected' : ''}`}
          onClick={() => setShowCustom((v) => !v)}
        >
          <Plus size={13} />
          <span>{otherLabel}</span>
        </button>
      </div>

      {showCustom && (
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            placeholder={customPlaceholder}
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
            }}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={addCustom}>
            <Plus size={14} /> Add
          </button>
        </div>
      )}
    </div>
  );
}
