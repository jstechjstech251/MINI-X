import React, { useState } from 'react';
import { LogOut, X } from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';

interface ExitConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onExit: () => void;
}

export const ExitConfirmDialog: React.FC<ExitConfirmDialogProps> = ({
  open,
  onCancel,
  onExit,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-minix-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/80 animate-fade-up"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-[28px] p-[1.5px] bg-gradient-to-br from-[#F5B727]/80 via-[#9D2CF5]/55 to-[#3A1D72] shadow-[0_24px_60px_-16px_rgba(124,42,232,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative rounded-[26.5px] bg-[#120826] p-5 text-center space-y-4 overflow-hidden">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="absolute top-3.5 right-3.5 h-9 w-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#C3B8DE] inline-flex items-center justify-center cursor-pointer z-10"
          >
            <X className="h-4 w-4" />
          </button>

          {/* 3D Royal Purple & Gold Exit Illustration */}
          <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#0A0418] border border-purple-400/20">
            {!imgFailed ? (
              <img
                src={APP_ASSETS.exitDialog3d}
                alt="MINI X Exit Door"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#2B145B] to-[#0D061D]">
                <LogOut className="h-14 w-14 text-[#F5B727]" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#120826] to-transparent"
            />
          </div>

          <div className="space-y-1.5 px-1">
            <h2
              id="exit-minix-title"
              className="font-display text-2xl font-bold text-[#F8F6FC]"
            >
              Are you sure?
            </h2>
            <p className="text-xs sm:text-sm text-[#C3B8DE] leading-relaxed">
              Do you want to exit <span className="font-semibold text-[#FFE066]">MINI X</span>? Your active tasks and coins stay safely saved.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[48px] px-4 rounded-2xl bg-[#1F1240] border border-purple-300/35 text-sm font-semibold text-[#F8F6FC] hover:bg-[#2B1859] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[48px] px-4 rounded-2xl gold-gradient-bg text-sm font-semibold text-[#110820] shadow-[0_10px_24px_-10px_rgba(245,183,39,0.72)] active:scale-[0.98] transition-transform cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
