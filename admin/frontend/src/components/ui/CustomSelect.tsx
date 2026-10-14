'use client';

import { useState, useRef, useEffect, CSSProperties } from 'react';
import { createPortal } from 'react-dom';

interface Option {
  id: string | number;
  label: string;
}

interface CustomSelectProps {
  label?: string;
  options: Option[];
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  /** Shorter trigger (42px) for dense rows/inline filters, matching .field-compact inputs */
  compact?: boolean;
}

export default function CustomSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Wybierz...',
  allowEmpty = true,
  compact = false,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dropdownStyle, setDropdownStyle] = useState<CSSProperties>({});
  const triggerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find(opt => opt.id === value);
  const filteredOptions = options.filter(opt =>
    (opt.label || '').toLowerCase().includes((searchTerm || '').toLowerCase())
  );

  // Click-outside: check both trigger and the portaled dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) return;
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on scroll so the dropdown doesn't float away from a moved trigger —
  // but 'scroll' fires via the capture phase for scroll events anywhere in the
  // document, including inside the dropdown's own scrollable option list, so
  // without this check every attempt to scroll the list closed it instantly.
  useEffect(() => {
    if (!isOpen) return;
    const close = (e: Event) => {
      if (dropdownRef.current?.contains(e.target as Node)) return;
      setIsOpen(false);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [isOpen]);

  // Focus search when opening
  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const openDropdown = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const maxDropdownHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const goUp = spaceBelow < Math.min(maxDropdownHeight, 200);

    setDropdownStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
      ...(goUp
        ? { bottom: window.innerHeight - rect.top + 5 }
        : { top: rect.bottom + 5 }),
    });
    setIsOpen(true);
  };

  const dropdown = isOpen && (
    <div
      ref={dropdownRef}
      className="glass"
      style={{
        ...dropdownStyle,
        background: 'rgba(255,255,255,0.98)',
        backdropFilter: 'blur(20px)',
        borderRadius: '10px',
        border: '1px solid rgba(0,0,0,0.08)',
        boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
        maxHeight: '320px',
        overflowY: 'auto',
        padding: '0.5rem',
        animation: 'csFadeIn 0.15s ease forwards',
      }}
    >
      <style>{`@keyframes csFadeIn { from { opacity:0; transform:translateY(-6px) } to { opacity:1; transform:translateY(0) } }`}</style>

      {/* Search box */}
      <div style={{ padding: '0.5rem', position: 'sticky', top: 0, background: 'rgba(255,255,255,0.95)', zIndex: 10, marginBottom: '0.5rem', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
        <div style={{ position: 'relative' }}>
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Szukaj..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '0.5rem 0.5rem 0.5rem 2.2rem', fontSize: '0.85rem', borderRadius: '6px', border: '1px solid rgba(0,0,0,0.1)', background: 'white' }}
          />
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }}>
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
      </div>

      {allowEmpty && (
        <div
          onClick={() => { onChange(''); setIsOpen(false); }}
          style={{ padding: '0.7rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem', opacity: 0.6, transition: 'background 0.2s' }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,0,0,0.03)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
        >
          {placeholder}
        </div>
      )}

      {filteredOptions.length > 0 ? (
        filteredOptions.map(opt => (
          <div
            key={opt.id}
            onClick={() => { onChange(opt.id); setIsOpen(false); }}
            style={{
              padding: '0.7rem 1rem',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '0.9rem',
              background: value === opt.id ? 'rgba(37, 99, 235,0.1)' : 'transparent',
              color: value === opt.id ? 'var(--primary-color)' : 'inherit',
              fontWeight: value === opt.id ? 700 : 500,
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = value === opt.id ? 'rgba(37, 99, 235,0.1)' : 'rgba(0,0,0,0.03)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = value === opt.id ? 'rgba(37, 99, 235,0.1)' : 'transparent'; }}
          >
            {opt.label}
          </div>
        ))
      ) : (
        <div style={{ padding: '2rem 1rem', textAlign: 'center', fontSize: '0.85rem', opacity: 0.5 }}>
          Nie znaleziono...
        </div>
      )}
    </div>
  );

  return (
    <div className="field" style={{ position: 'relative' }}>
      {label && <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.5rem', opacity: 0.6 }}>{label}</label>}

      <div
        ref={triggerRef}
        onClick={() => (isOpen ? setIsOpen(false) : openDropdown())}
        className="glass"
        style={{
          height: compact ? '38px' : '44px',
          padding: compact ? '0 0.75rem' : '0 1rem',
          borderRadius: '8px',
          border: isOpen ? '1px solid var(--primary-color)' : '1px solid rgba(0,0,0,0.12)',
          background: 'white',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: compact ? '0.84rem' : '0.92rem',
          transition: 'all 0.2s',
          boxShadow: isOpen ? '0 0 0 3px rgba(37, 99, 235,0.2)' : '0 2px 4px rgba(0,0,0,0.02)',
        }}
      >
        <span style={{ opacity: selectedOption ? 1 : 0.5 }}>{selectedOption?.label || placeholder}</span>
        <svg
          width={compact ? 16 : 20} height={compact ? 16 : 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', opacity: 0.5, flexShrink: 0 }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>

      {typeof window !== 'undefined' && createPortal(dropdown, document.body)}
    </div>
  );
}
