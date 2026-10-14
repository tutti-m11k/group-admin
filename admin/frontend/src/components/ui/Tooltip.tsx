'use client';

import { ReactNode } from 'react';

interface TooltipProps {
  content: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
}

export default function Tooltip({ content, children, position = 'top' }: TooltipProps) {
  return (
    <div className="has-tooltip" style={{ borderBottom: 'none' }}>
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
