import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const icon =
    toast.tone === 'success' ? (
      <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0" />
    ) : toast.tone === 'error' ? (
      <AlertCircle className="h-4 w-4 text-[#FCA5A5] shrink-0" />
    ) : (
      <Info className="h-4 w-4 text-[#B79CED] shrink-0" />
    );

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-sm w-[calc(100%-2rem)]"
      role="status"
      aria-live="polite"
    >
      <button
        type="button"
        onClick={onDismiss}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#181324] hairline-gold text-left text-sm text-[#F6F4FA] shadow-2xl shadow-black/50 cursor-pointer animate-fade-up"
      >
        {icon}
        <span className="flex-1 leading-snug">{toast.message}</span>
      </button>
    </div>
  );
};
