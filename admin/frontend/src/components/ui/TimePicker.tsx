'use client';

import React, { useState, useEffect } from 'react';

interface TimePickerProps {
  value: string; // HH:MM
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  compact?: boolean;
}

export default function TimePicker({ value, onChange, placeholder = 'Wybierz godzinę', required = false, compact = false }: TimePickerProps) {
  const [internalValue, setInternalValue] = useState(value ? value.substring(0, 5) : '');

  // Resync when the value arrives/changes from the parent after mount
  // (e.g. EventModal loads initialData asynchronously in an effect).
  useEffect(() => {
    setInternalValue(value ? value.substring(0, 5) : '');
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/[^0-9]/g, '');
    
    // Auto insert colon
    if (val.length > 2) {
      val = val.substring(0, 2) + ':' + val.substring(2, 4);
    }

    setInternalValue(val);

    // Only broadcast change if length is 5 (valid format)
    if (val.length === 5) {
      onChange(val);
    }
  };

  const handleBlur = () => {
    // Basic validation on blur
    if (internalValue.length > 0 && internalValue.length < 5) {
      // pad or clear
      setInternalValue('');
      onChange('');
    } else if (internalValue.length === 5) {
      const [h, m] = internalValue.split(':');
      if (parseInt(h) > 23 || parseInt(m) > 59) {
        setInternalValue(''); // Reset if invalid time
        onChange('');
      }
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input
        type="text"
        value={internalValue}
        onChange={handleChange}
        onBlur={handleBlur}
        required={required}
        placeholder={placeholder}
        maxLength={5}
        style={{
          width: '100%',
          height: compact ? '38px' : '44px',
          padding: compact ? '0 2rem 0 0.7rem' : '0 2.5rem 0 1rem',
          fontSize: compact ? '0.84rem' : '0.92rem',
          background: 'rgba(255, 255, 255, 0.5)',
          border: '1px solid var(--card-border)',
          borderRadius: '8px',
          color: 'inherit',
          transition: 'all 0.2s',
          fontFamily: 'inherit'
        }}
      />
      <svg 
        width={compact ? 15 : 18} height={compact ? 15 : 18} viewBox="0 0 24 24" fill="none" stroke="var(--primary-color)" 
        strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" 
        style={{ position: 'absolute', right: compact ? '0.65rem' : '1rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.5, pointerEvents: 'none' }}
      >
        <circle cx="12" cy="12" r="10"></circle>
        <polyline points="12 6 12 12 16 14"></polyline>
      </svg>
    </div>
  );
}
