import React from 'react';

interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'hero' | 'subtle';
  className?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  className = '',
  onClick,
}) => {
  const baseStyle =
    variant === 'hero'
      ? 'luxury-card-hero'
      : variant === 'subtle'
        ? 'bg-[#110E19]/70 hairline-border'
        : 'luxury-surface';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left rounded-2xl p-4 sm:p-5 transition-colors duration-150 hover:border-[#D4AF37]/35 active:scale-[0.995] cursor-pointer ${baseStyle} ${className}`}
      >
        {children}
      </button>
    );
  }

  return (
    <div className={`rounded-2xl p-4 sm:p-5 ${baseStyle} ${className}`}>
      {children}
    </div>
  );
};
