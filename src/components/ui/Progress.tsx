import React from 'react';

interface ProgressRingProps {
  progress: number; // 0 to 100
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  progress,
  size = 80,
  strokeWidth = 6,
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(100, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="minix-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F0D27D" />
            <stop offset="65%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#B79CED" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(183, 156, 237, 0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#minix-ring-grad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
          {label && (
            <span className="font-mono tabular-nums text-xs font-semibold text-[#F6F4FA] leading-none">
              {label}
            </span>
          )}
          {sublabel && (
            <span className="text-[10px] text-[#B4ABCA] mt-0.5 leading-none">{sublabel}</span>
          )}
        </div>
      )}
    </div>
  );
};

interface ProgressBarProps {
  progress: number; // 0 to 100
  heightClass?: string;
  labelLeft?: string;
  labelRight?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  heightClass = 'h-2',
  labelLeft,
  labelRight,
}) => {
  const clamped = Math.max(0, Math.min(100, progress));
  return (
    <div className="w-full">
      {(labelLeft || labelRight) && (
        <div className="flex items-center justify-between text-xs mb-2 gap-3">
          <span className="text-[#B4ABCA] truncate">{labelLeft}</span>
          <span className="font-mono tabular-nums text-[#F0D27D] shrink-0">{labelRight}</span>
        </div>
      )}
      <div
        className={`w-full rounded-full bg-white/[0.06] overflow-hidden ${heightClass}`}
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${clamped}%`,
            background: 'linear-gradient(90deg, #B79CED 0%, #D4AF37 70%, #F0D27D 100%)',
          }}
        />
      </div>
    </div>
  );
};
