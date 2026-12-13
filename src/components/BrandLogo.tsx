import React from 'react';

interface BrandLogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ inverted = false, size = 'md' }) => {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        className={`${iconDim} shrink-0`}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="14" fill="#059669" />
        <path
          d="M17 23L28.5 44L44.5 21.5"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M36.5 20.5H46.5V30.5"
          stroke="#FFFFFF"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="45.5" cy="43.5" r="3.5" fill="#0F2942" stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight ${textSize} ${
          inverted ? 'text-white' : 'text-slate-900'
        }`}
      >
        VENDEFÁCIL <span className={inverted ? 'text-emerald-300' : 'text-emerald-600'}>AI</span>
      </span>
    </span>
  );
};
