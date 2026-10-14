'use client';

import React, { useState, useRef, useEffect, CSSProperties } from 'react';
import { createPortal } from 'react-dom';

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  upwards?: boolean;
  minDate?: string;
  maxDate?: string;
  compact?: boolean;
}

export default function DatePicker({
  value,
  onChange,
  placeholder = 'Wybierz datę',
  required = false,
  upwards = false,
  minDate,
  maxDate,
  compact = false,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<CSSProperties>({});
  const triggerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [viewDate, setViewDate] = useState(() => (value ? new Date(value) : new Date()));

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

  // Close on scroll so dropdown doesn't float away
  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [isOpen]);

  const openDropdown = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const dropdownHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const goUp = upwards || spaceBelow < dropdownHeight;

    setDropdownStyle({
      position: 'fixed',
      left: rect.left,
      width: Math.max(rect.width, 280),
      zIndex: 9999,
      ...(goUp
        ? { bottom: window.innerHeight - rect.top + 8 }
        : { top: rect.bottom + 8 }),
    });
    setIsOpen(true);
  };

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(year, month + 1, 1));
  };

  const handleDaySelect = (day: number) => {
    const formatted = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(formatted);
    setIsOpen(false);
  };

  const firstDayIdx = (() => {
    const d = new Date(year, month, 1).getDay() - 1;
    return d === -1 ? 6 : d;
  })();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const calendarDays: { day: number; isCurrent: boolean }[] = [];
  for (let i = firstDayIdx - 1; i >= 0; i--) calendarDays.push({ day: daysInPrevMonth - i, isCurrent: false });
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push({ day: i, isCurrent: true });
  const remaining = 42 - calendarDays.length;
  for (let i = 1; i <= remaining; i++) calendarDays.push({ day: i, isCurrent: false });

  const dayNames = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Ndz'];
  const monthNames = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];

  const displayValue = value
    ? new Date(value).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  const dropdown = isOpen && (
    <div
      ref={dropdownRef}
      className="glass"
      style={{
        ...dropdownStyle,
        padding: '1rem',
        background: 'rgba(255,255,255,0.98)',
        backdropFilter: 'blur(20px)',
        boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
        borderRadius: '12px',
        border: '1px solid rgba(0,0,0,0.08)',
        animation: 'dpFadeIn 0.15s ease forwards',
      }}
    >
      <style>{`@keyframes dpFadeIn { from { opacity:0; transform:translateY(-6px) } to { opacity:1; transform:translateY(0) } }`}</style>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <button type="button" onClick={handlePrevMonth} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <strong style={{ fontSize: '1rem' }}>{monthNames[month]} {year}</strong>
        <button type="button" onClick={handleNextMonth} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', textAlign: 'center', marginBottom: '0.5rem' }}>
        {dayNames.map(name => <span key={name} style={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.5 }}>{name}</span>)}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
        {calendarDays.map((d, i) => {
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
          const isSelected = value === dateStr && d.isCurrent;
          const isToday = new Date().toISOString().split('T')[0] === dateStr && d.isCurrent;
          const isDisabled = !d.isCurrent || !!(minDate && dateStr < minDate) || !!(maxDate && dateStr > maxDate);

          return (
            <button
              key={i}
              type="button"
              disabled={isDisabled}
              onClick={() => !isDisabled && handleDaySelect(d.day)}
              style={{
                aspectRatio: '1',
                background: isSelected ? 'var(--primary-color)' : (isToday ? 'rgba(37, 99, 235,0.1)' : 'transparent'),
                color: isSelected ? 'white' : (d.isCurrent ? (isDisabled ? 'rgba(0,0,0,0.1)' : 'inherit') : 'rgba(0,0,0,0.2)'),
                border: 'none',
                borderRadius: '8px',
                fontWeight: isSelected || isToday ? 800 : 500,
                cursor: isDisabled ? 'default' : 'pointer',
                opacity: isDisabled && d.isCurrent ? 0.3 : 1,
                outline: isToday && !isSelected ? '2px solid var(--primary-color)' : 'none',
                outlineOffset: '-2px',
                transition: 'all 0.1s',
              }}
              onMouseEnter={e => { if (d.isCurrent && !isSelected && !isDisabled) e.currentTarget.style.background = 'rgba(0,0,0,0.05)'; }}
              onMouseLeave={e => { if (d.isCurrent && !isSelected && !isDisabled) e.currentTarget.style.background = isToday ? 'rgba(37, 99, 235,0.1)' : 'transparent'; }}
            >
              {d.day}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div ref={triggerRef} style={{ position: 'relative', width: '100%' }}>
      <div
        onClick={() => (isOpen ? setIsOpen(false) : openDropdown())}
        style={{
          width: '100%',
          height: compact ? '38px' : '44px',
          padding: compact ? '0 0.75rem' : '0 1rem',
          fontSize: compact ? '0.84rem' : '0.92rem',
          background: isOpen ? 'white' : 'rgba(255,255,255,0.5)',
          border: '1px solid',
          borderColor: isOpen ? 'var(--primary-color)' : 'var(--card-border)',
          borderRadius: '8px',
          color: value ? 'inherit' : 'rgba(0,0,0,0.5)',
          cursor: 'pointer',
          transition: 'all 0.2s',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: isOpen ? '0 0 0 3px rgba(37, 99, 235,0.2)' : 'none',
        }}
      >
        <span style={{ userSelect: 'none' }}>{displayValue || placeholder}</span>
        <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" fill="none" stroke="var(--primary-color)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </div>

      {typeof window !== 'undefined' && createPortal(dropdown, document.body)}

      {required && (
        <input type="text" style={{ opacity: 0, position: 'absolute', pointerEvents: 'none', height: 0, width: 0 }} value={value} onChange={() => {}} required />
      )}
    </div>
  );
}
