import React from 'react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  compact?: boolean;
  dark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ to = '/', compact = false, dark = false }) => {
  const inner = (
    <div className="flex items-center gap-2.5 select-none">
      <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${dark ? 'bg-white text-emeraldBrand-700' : 'bg-emeraldBrand-600 text-white'} shadow-sm`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 16c2.5-5.5 6-8 9-8s6.5 2.5 9 8" />
          <path d="M3 16h18" />
          <path d="M7.5 16v2.5M12 16v3M16.5 16v2.5" />
          <path d="M12 5a2 2 0 1 0 0-0.01" strokeWidth="2.8" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`font-display text-sm font-extrabold tracking-tight ${dark ? 'text-white' : 'text-ink-900'}`}>
            THE FOOD BRIDGE
          </div>
          <div className={`text-[10px] font-medium tracking-wide ${dark ? 'text-emeraldBrand-100' : 'text-ink-500'}`}>
            Extra food to empty plates
          </div>
        </div>
      )}
    </div>
  );

  return to ? <Link to={to} className="inline-flex">{inner}</Link> : inner;
};
