import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm' }) => {
  const isLarge = size === 'lg';
  const boxClass = isLarge
    ? 'w-11 h-11 rounded-xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04]'
    : 'w-8 h-8 rounded-lg bg-surface border border-outline';
  const svgSize = isLarge ? 22 : 16;

  return (
    <div className={`${boxClass} flex items-center justify-center shrink-0`}>
      <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="8" height="8" rx="2" fill="#FAFAFA" />
        <rect x="13" y="3" width="8" height="8" rx="4" fill="#10B981" />
        <rect x="3" y="13" width="8" height="8" rx="4" fill="#27272A" />
        <rect x="13" y="13" width="8" height="8" rx="2" fill="#FAFAFA" />
      </svg>
    </div>
  );
};
