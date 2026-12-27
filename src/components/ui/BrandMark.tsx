import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  showWordmark?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'md',
  showTagline = false,
  showWordmark = true,
}) => {
  const iconDim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-14 w-14' : 'h-9 w-9';
  const textClass =
    size === 'sm'
      ? 'text-base tracking-[0.14em]'
      : size === 'lg'
        ? 'text-3xl tracking-[0.18em]'
        : 'text-lg tracking-[0.16em]';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${iconDim} rounded-xl bg-gradient-to-br from-[#281A42] to-[#110C1A] hairline-gold flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-[62%] h-[62%]">
          <defs>
            <linearGradient id="minix-gold-stroke" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5DC93" />
              <stop offset="55%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#A68320" />
            </linearGradient>
          </defs>
          <path
            d="M7 9L18 27L29 9"
            stroke="url(#minix-gold-stroke)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11 27L18 15L25 27"
            stroke="#B79CED"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="16"
            y="6"
            width="4"
            height="4"
            transform="rotate(45 18 8)"
            fill="url(#minix-gold-stroke)"
          />
        </svg>
      </div>
      {showWordmark && (
        <div className="min-w-0">
          <div className={`font-display font-bold leading-none text-[#F6F4FA] whitespace-nowrap ${textClass}`}>
            MINI <span className="gold-gradient-text">X</span>
          </div>
          {showTagline && (
            <div className="mt-1.5 text-[11px] font-medium tracking-[0.22em] text-[#B4ABCA] whitespace-nowrap">
              MINI REWARDS. BIG EXPERIENCE.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
