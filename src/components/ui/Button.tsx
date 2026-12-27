import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'gold-gradient-bg text-[#0B0810] font-semibold hover:brightness-110 active:scale-[0.985]',
  secondary:
    'bg-[#23163A] text-[#F6F4FA] font-medium hairline-border hover:bg-[#2D1D4B] active:scale-[0.985]',
  outline:
    'bg-transparent text-[#F0D27D] font-medium hairline-gold hover:bg-[#D4AF37]/10 active:scale-[0.985]',
  ghost:
    'bg-transparent text-[#B4ABCA] font-medium hover:text-[#F6F4FA] hover:bg-white/5 active:scale-[0.985]',
  danger:
    'bg-[#3A161F] text-[#FCA5A5] font-medium border border-[#F87171]/30 hover:bg-[#491B27] active:scale-[0.985]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-4 text-xs rounded-xl gap-1.5',
  md: 'min-h-[44px] px-5 text-sm rounded-xl gap-2',
  lg: 'min-h-[50px] px-6 text-sm rounded-2xl gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
};
