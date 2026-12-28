import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Coins,
  Crown,
  ExternalLink,
  Gift,
  Info,
  Percent,
  Send,
  ShieldCheck,
  Tag,
  Ticket,
} from 'lucide-react';
import { formatCoins, formatRelativeDate } from '../../services/currency';
import { buildExternalLaunchHref, toSafeHttpUrl } from '../../services/externalLinks';
import type { PromoRedemption } from '../../types/models';

interface PromoCodeViewProps {
  telegramChannelLink: string;
  myRedemptions: PromoRedemption[];
  unreadNotifications?: number;
  onBack: () => void;
  onOpenNotifications?: () => void;
  onRedeem: (code: string) => Promise<{ rewardCoins: number; code: string }>;
}

export const PromoCodeView: React.FC<PromoCodeViewProps> = ({
  telegramChannelLink,
  myRedemptions,
  unreadNotifications = 0,
  onBack,
  onOpenNotifications,
  onRedeem,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ code: string; rewardCoins: number } | null>(null);

  const safeTelegramUrl = toSafeHttpUrl(telegramChannelLink);
  const externalTelegramHref = buildExternalLaunchHref(safeTelegramUrl);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmed = codeInput.trim().toUpperCase();
    if (trimmed.length < 3) {
      setError('Please enter a valid promo code.');
      return;
    }

    setLoading(true);
    try {
      const result = await onRedeem(trimmed);
      setSuccess(result);
      setCodeInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to redeem promo code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-6 animate-fade-up">
      {/* Top Full-Screen Brand Header */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to tasks"
          className="h-11 w-11 rounded-full bg-[#1C0D3B] border-2 border-[#F5B727]/80 hover:border-[#FFE066] flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#FDE68A] via-[#F5B727] to-[#B45309] flex items-center justify-center text-[#1A0D02] shrink-0">
            <Crown className="h-5 w-5 fill-current" />
          </span>
          <div className="min-w-0 text-left">
            <div className="font-display text-lg sm:text-xl font-extrabold italic tracking-wide leading-none gold-gradient-text whitespace-nowrap">
              MINI X
            </div>
            <div className="text-[10px] text-[#E9D5FF] tracking-wide leading-tight whitespace-nowrap truncate">
              Mini Rewards. Big Experience.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenNotifications?.()}
          aria-label="Open notifications"
          className="relative h-11 w-11 rounded-full bg-[#1C0D3B] border border-purple-300/45 hover:border-[#F5B727]/65 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
        >
          <Bell className="h-5 w-5" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] border border-[#0B041A] text-[10px] font-bold text-white flex items-center justify-center font-mono">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </button>
      </div>

      {/* Glowing Hero Banner: Promo Code */}
      <div className="relative overflow-hidden rounded-3xl px-4 py-4 sm:px-6 sm:py-5 bg-gradient-to-r from-[#2E0F6B] via-[#4C1D95] to-[#230B52] border border-[#F5B727]/55">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-[#FFE066] via-[#F5B727] to-[#D97706] border border-[#FFF7D6]/60 flex items-center justify-center text-[#3B1702] shrink-0">
              <Ticket className="h-8 w-8" />
              <span className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-[#6D28D9] border-2 border-[#FFF7D6] flex items-center justify-center text-white">
                <Percent className="h-3 w-3 stroke-[3]" />
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold italic leading-tight tracking-tight truncate">
                <span className="text-white">Promo </span>
                <span className="text-[#FFE066]">Code</span>
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#E9D5FF] truncate">
                Enter Promo Code &amp;{' '}
                <span className="font-bold text-[#FFE066]">Get Reward!</span>
              </p>
            </div>
          </div>

          <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-[#7C2AE8] via-[#9333EA] to-[#4C1D95] border border-[#F5B727]/70 flex items-center justify-center text-[#FFE066] shrink-0">
            <Gift className="h-8 w-8" />
            <span className="absolute -bottom-1.5 -left-2 h-6 w-6 rounded-full bg-[#FFE066] border-2 border-[#B45309] flex items-center justify-center text-[#5C2A03]">
              <Coins className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* How It Works? 3-Step Card */}
      <div className="rounded-3xl overflow-hidden bg-gradient-to-b from-[#1D0B42] to-[#110628] border border-[#A855F7]/70">
        <div className="px-4 py-2.5 bg-gradient-to-r from-[#381373] via-[#260D54] to-[#1B0A3E] border-b border-purple-400/35 flex items-center gap-2">
          <span className="h-6 w-6 rounded-full bg-[#9333EA] flex items-center justify-center text-white shrink-0">
            <Info className="h-4 w-4" />
          </span>
          <span className="text-sm sm:text-base font-extrabold italic text-[#FFE066]">
            How It Works?
          </span>
        </div>

        <div className="px-3 py-4 sm:px-5 sm:py-5 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start gap-1.5 sm:gap-2 text-center">
          {/* Step 1 */}
          <div className="flex flex-col items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-full bg-[#7C2AE8] border border-purple-300/60 text-xs font-extrabold text-white flex items-center justify-center font-mono">
              1
            </span>
            <span className="h-11 w-11 rounded-2xl bg-[#0D2C4D] border border-[#38BDF8]/50 flex items-center justify-center text-[#38BDF8]">
              <Send className="h-6 w-6 -ml-0.5" />
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-white leading-tight">
              Join Our
              <br />
              Telegram Channel
            </span>
          </div>

          <ChevronRight className="h-5 w-5 text-[#C084FC] mt-9 shrink-0" />

          {/* Step 2 */}
          <div className="flex flex-col items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-full bg-[#7C2AE8] border border-purple-300/60 text-xs font-extrabold text-white flex items-center justify-center font-mono">
              2
            </span>
            <span className="h-11 w-11 rounded-2xl bg-[#3A280A] border border-[#F5B727]/60 flex items-center justify-center text-[#FFE066]">
              <Ticket className="h-6 w-6" />
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-white leading-tight">
              Enter the
              <br />
              Promo Code
            </span>
          </div>

          <ChevronRight className="h-5 w-5 text-[#C084FC] mt-9 shrink-0" />

          {/* Step 3 */}
          <div className="flex flex-col items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-full bg-[#7C2AE8] border border-purple-300/60 text-xs font-extrabold text-white flex items-center justify-center font-mono">
              3
            </span>
            <span className="h-11 w-11 rounded-2xl bg-[#3A280A] border border-[#F5B727]/60 flex items-center justify-center text-[#FFE066]">
              <Coins className="h-6 w-6" />
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-white leading-tight">
              Get Your
              <br />
              Coins
            </span>
          </div>
        </div>
      </div>

      {/* Form: Enter Promo Code + Telegram Card + Confirm Button */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Enter Promo Code Box */}
        <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-b from-[#230E4E] to-[#120729] border border-[#A855F7]/75 space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#F59E0B] to-[#EF4444] flex items-center justify-center text-white shrink-0">
              <Gift className="h-4 w-4" />
            </span>
            <label
              htmlFor="promo-code-input"
              className="text-base sm:text-lg font-extrabold italic text-white cursor-pointer"
            >
              Enter Promo Code
            </label>
          </div>

          <div className="relative">
            <Tag className="h-5 w-5 text-[#C084FC] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="promo-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter Promo Code Here..."
              autoCapitalize="characters"
              autoComplete="off"
              className="w-full min-h-[54px] pl-12 pr-4 rounded-2xl bg-[#0D061C] border border-purple-300/45 focus:border-[#F5B727] font-mono text-base sm:text-lg font-bold tracking-[0.08em] text-[#FFE066] placeholder:font-sans placeholder:font-normal placeholder:italic placeholder:tracking-normal placeholder:text-[#A396C2] transition-colors"
            />
          </div>

          {error && (
            <div
              className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[#2E121C] border border-[#F87171]/45 text-xs text-[#FCA5A5]"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[#0F2A22] border border-[#34D399]/45 text-xs text-[#6EE7B7]"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Promo code <strong>{success.code}</strong> redeemed! +
                {formatCoins(success.rewardCoins)} coins credited to your wallet.
              </span>
            </div>
          )}
        </div>

        {/* Our Telegram Channel Strip */}
        {safeTelegramUrl && (
          <div className="rounded-2xl px-4 py-3.5 bg-gradient-to-r from-[#1A0D3D] via-[#261257] to-[#170A35] border border-purple-300/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-11 w-11 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#0284C7] flex items-center justify-center text-white shrink-0">
                <Send className="h-5 w-5 -ml-0.5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
                  Our Telegram Channel
                </div>
                <div className="text-[11px] sm:text-xs text-[#C3B8DE] truncate mt-0.5">
                  Join for Latest Updates &amp; More Offers
                </div>
              </div>
            </div>
            <a
              href={externalTelegramHref}
              target="_blank"
              rel="noopener noreferrer external"
              className="min-h-[40px] px-4 rounded-full bg-gradient-to-r from-[#7C2AE8] to-[#9333EA] border border-purple-200/60 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 hover:brightness-110 transition-all shrink-0 whitespace-nowrap"
            >
              <span>Join Now</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Giant Golden Confirm Button flanked by Chevrons */}
        <div className="flex items-center justify-center gap-2 sm:gap-3 pt-1">
          <ChevronsLeft className="h-7 w-7 text-[#F5B727] shrink-0" aria-hidden="true" />
          <button
            type="submit"
            disabled={loading}
            className="flex-1 max-w-sm min-h-[56px] px-6 rounded-full gold-gradient-bg border-2 border-[#FFF7D6]/70 text-[#1A0D02] font-extrabold text-lg sm:text-xl inline-flex items-center justify-center gap-2.5 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="h-7 w-7 rounded-full bg-[#1A0D02] flex items-center justify-center text-[#FFE066] shrink-0">
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
            <span>{loading ? 'Checking…' : 'Confirm'}</span>
          </button>
          <ChevronsRight className="h-7 w-7 text-[#F5B727] shrink-0" aria-hidden="true" />
        </div>

        {/* Use Valid Promo Code Only pill */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1A0C3A] border border-purple-300/35 text-xs font-semibold text-[#E9D5FF]">
            <ShieldCheck className="h-4 w-4 text-[#FFE066]" />
            <span>Use Valid Promo Code Only</span>
          </div>
        </div>
      </form>

      {/* Redeemed History */}
      {myRedemptions.length > 0 && (
        <section className="space-y-2.5 pt-2">
          <h2 className="text-sm sm:text-base font-bold text-white px-1">Redeemed History</h2>
          <div className="rounded-2xl overflow-hidden bg-[#120729] border border-purple-400/30 divide-y divide-purple-400/20">
            {myRedemptions.map((rec) => (
              <div
                key={rec.id}
                className="px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono text-sm font-bold text-white truncate">
                    {rec.code}
                  </div>
                  <div className="text-[11px] text-[#C3B8DE]">
                    {formatRelativeDate(rec.redeemedAt)}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-sm font-extrabold text-[#34D399] shrink-0">
                  +{formatCoins(rec.rewardCoins)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
