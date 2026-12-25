import React from 'react';

export const IosIcon: React.FC<{ from: string; to: string; children: React.ReactNode; className?: string }> = ({
  from,
  to,
  children,
  className = 'w-8 h-8 rounded-[9px]'
}) => (
  <span
    className={`${className} inline-flex items-center justify-center text-white shrink-0`}
    style={{ background: `linear-gradient(180deg, ${from} 0%, ${to} 100%)`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)' }}
  >
    {children}
  </span>
);
