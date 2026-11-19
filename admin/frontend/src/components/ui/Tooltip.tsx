'use client';

import { ReactNode } from 'react';

interface TooltipProps {
  content: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
  block?: boolean;
}

export default function Tooltip({ content, children, position = 'top', block = false }: TooltipProps) {
  return (
    <div className="has-tooltip" style={{ borderBottom: 'none', ...(block ? { display: 'block', minWidth: 0, maxWidth: '100%', height: '100%' } : {}) }}>
      {children}
      <div className="tooltip-box" style={{ 
        bottom: position === 'top' ? '125%' : 'auto', 
        top: position === 'bottom' ? '125%' : 'auto' 
      }}>
        {content}
      </div>
    </div>
  );
}
