'use client';

import React from 'react';

interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  onClose: () => void;
}

export default function Toast({ message, type = 'success', onClose }: ToastProps) {
  const getColors = () => {
    switch (type) {
      case 'success': return { bg: 'rgba(76, 175, 80, 0.15)', border: 'rgba(76, 175, 80, 0.3)', icon: '#4CAF50' };
      case 'error': return { bg: 'rgba(244, 67, 54, 0.15)', border: 'rgba(244, 67, 54, 0.3)', icon: '#F44336' };
      default: return { bg: 'rgba(33, 150, 243, 0.15)', border: 'rgba(33, 150, 243, 0.3)', icon: '#2196F3' };
    }
  };

  const colors = getColors();

  return (
    <div 
      className="glass" 
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem 1.25rem',
        minWidth: '280px',
        maxWidth: '400px',
        borderRadius: '16px',
        background: `linear-gradient(135deg, rgba(255,255,255,0.8), ${colors.bg})`,
        border: `1px solid ${colors.border}`,
        boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
        backdropFilter: 'blur(12px)',
        pointerEvents: 'auto',
        animation: 'toastIn 0.4s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
        zIndex: 10000
      }}
    >
      <div style={{
        width: '24px',
        height: '24px',
        borderRadius: '50%',
        background: colors.icon,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0
      }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {type === 'success' && <polyline points="20 6 9 17 4 12" />}
          {type === 'error' && (
            <>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </>
          )}
          {type === 'info' && (
            <>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </>
          )}
        </svg>
      </div>

      <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#333', flex: 1 }}>{message}</span>

      <button 
        onClick={onClose}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '1.2rem',
          cursor: 'pointer',
          opacity: 0.3,
          padding: '0.2rem'
        }}
      >
        &times;
      </button>

      <style jsx>{`
        @keyframes toastIn {
          from {
            transform: translateX(100%) scale(0.9);
            opacity: 0;
          }
          to {
            transform: translateX(0) scale(1);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
