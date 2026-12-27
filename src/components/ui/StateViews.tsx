import React from 'react';
import { AlertCircle, CheckCircle2, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export const LoadingListSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="flex items-center justify-between gap-4 p-4 rounded-2xl hairline-border bg-[#110E19]/60"
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="h-10 w-10 rounded-xl skeleton-shimmer shrink-0" />
          <div className="space-y-2 flex-1 max-w-[240px]">
            <div className="h-3.5 w-3/4 rounded-md skeleton-shimmer" />
            <div className="h-2.5 w-1/2 rounded-md skeleton-shimmer" />
          </div>
        </div>
        <div className="h-5 w-16 rounded-md skeleton-shimmer shrink-0" />
      </div>
    ))}
  </div>
);

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl hairline-border bg-[#110E19]/50">
    <div className="h-12 w-12 rounded-2xl bg-[#23163A] hairline-border flex items-center justify-center text-[#B79CED] mb-4">
      {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
    </div>
    <h3 className="text-base font-semibold text-[#F6F4FA]">{title}</h3>
    <p className="mt-1.5 text-sm text-[#B4ABCA] max-w-sm leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <Button variant="secondary" size="sm" onClick={onAction} className="mt-5">
        {actionLabel}
      </Button>
    )}
  </div>
);

interface ErrorStateProps {
  title?: string;
  description: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load data',
  description,
  onRetry,
}) => (
  <div
    className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-2xl border border-[#F87171]/25 bg-[#1B1018]"
    role="alert"
  >
    <div className="h-11 w-11 rounded-2xl bg-[#3A161F] flex items-center justify-center text-[#FCA5A5] mb-3.5">
      <AlertCircle className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold text-[#F6F4FA]">{title}</h3>
    <p className="mt-1.5 text-sm text-[#B4ABCA] max-w-sm leading-relaxed">{description}</p>
    {onRetry && (
      <Button
        variant="secondary"
        size="sm"
        onClick={onRetry}
        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        className="mt-5"
      >
        Try Again
      </Button>
    )}
  </div>
);

interface SuccessNoticeProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SuccessNotice: React.FC<SuccessNoticeProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div
    className="flex flex-col items-center justify-center text-center py-8 px-6 rounded-2xl border border-[#34D399]/25 bg-[#0F1B1A]"
    role="status"
  >
    <div className="h-11 w-11 rounded-2xl bg-[#133229] flex items-center justify-center text-[#34D399] mb-3.5">
      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold text-[#F6F4FA]">{title}</h3>
    <p className="mt-1.5 text-sm text-[#B4ABCA] max-w-sm leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <Button variant="primary" size="sm" onClick={onAction} className="mt-5">
        {actionLabel}
      </Button>
    )}
  </div>
);
