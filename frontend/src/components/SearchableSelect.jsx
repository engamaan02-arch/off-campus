import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';

const OTHER_OPTION = '__OTHER__';

export default function SearchableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Search and select…',
  searchPlaceholder = 'Type to search…',
  otherLabel = 'Other (Enter manually)',
  customPlaceholder = 'Type your custom value',
  required = false,
}) {
  const isKnown = value === '' || options.includes(value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [otherMode, setOtherMode] = useState(!isKnown);
  const wrapRef = useRef(null);
  const searchRef = useRef(null);
  const customRef = useRef(null);

  useEffect(() => {
    if (value && !options.includes(value)) {
      setOtherMode(true);
    }
  }, [value, options]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 10);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    const terms = q.split(/\s+/);
    return options.filter((name) => {
      const lower = name.toLowerCase();
      return terms.every((t) => lower.includes(t));
    });
  }, [query, options]);

  const selectOption = (choice) => {
    if (choice === OTHER_OPTION) {
      setOtherMode(true);
      onChange?.(options.includes(value) ? '' : value);
      setOpen(false);
      setQuery('');
      setTimeout(() => customRef.current?.focus(), 20);
      return;
    }
    setOtherMode(false);
    onChange?.(choice);
    setOpen(false);
    setQuery('');
  };

  const clearSelection = (e) => {
    e.stopPropagation();
    setOtherMode(false);
    setQuery('');
    onChange?.('');
  };

  const triggerLabel = otherMode ? otherLabel : value || placeholder;

  return (
    <div ref={wrapRef} className="college-select">
      <button
        type="button"
        className={`input college-select-trigger ${open ? 'open' : ''} ${!value && !otherMode ? 'placeholder' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="college-select-value">{triggerLabel}</span>
        <span className="college-select-actions">
          {(value || otherMode) && (
            <span
              role="button"
              tabIndex={0}
              className="college-select-clear"
              aria-label="Clear selection"
              onClick={clearSelection}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') clearSelection(e);
              }}
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown size={16} className={`college-select-chevron ${open ? 'open' : ''}`} />
        </span>
      </button>

      {open && (
        <div className="college-select-menu" role="listbox">
          <div className="college-select-search-wrap">
            <Search size={15} color="var(--text-muted)" />
            <input
              ref={searchRef}
              type="text"
              className="college-select-search"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="college-select-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="college-select-list">
            {filtered.length === 0 ? (
              <div className="college-select-empty">
                No match for &ldquo;{query}&rdquo;. Select <strong>Other</strong> below to enter it manually.
              </div>
            ) : (
              filtered.map((name) => {
                const selected = !otherMode && value === name;
                return (
                  <button
                    key={name}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`college-select-option ${selected ? 'selected' : ''}`}
                    onClick={() => selectOption(name)}
                  >
                    <span>{name}</span>
                    {selected && <Check size={15} />}
                  </button>
                );
              })
            )}
          </div>

          <div className="college-select-footer">
            <button
              type="button"
              role="option"
              aria-selected={otherMode}
              className={`college-select-option other ${otherMode ? 'selected' : ''}`}
              onClick={() => selectOption(OTHER_OPTION)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Plus size={15} />
                <span>{otherLabel}</span>
              </span>
              {otherMode && <Check size={15} />}
            </button>
          </div>
        </div>
      )}

      {otherMode && (
        <input
          ref={customRef}
          className="input"
          required={required}
          style={{ marginTop: 8 }}
          placeholder={customPlaceholder}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
    </div>
  );
}
