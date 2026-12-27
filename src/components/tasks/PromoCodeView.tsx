import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Send,
  Ticket,
} from 'lucide-react';
import { formatCoins, formatRelativeDate } from '../../services/currency';
import type { PromoRedemption } from '../../types/models';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/StateViews';

interface PromoCodeViewProps {
  telegramChannelLink: string;
  myRedemptions: PromoRedemption[];
  onBack: () => void;
  onRedeem: (code: string) => Promise<{ rewardCoins: number; code: string }>;
}

export const PromoCodeView: React.FC<PromoCodeViewProps> = ({
  telegramChannelLink,
  myRedemptions,
  onBack,
  onRedeem,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ code: string; rewardCoins: number } | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmed = codeInput.trim().toUpperCase();
    if (trimmed.length < 3) {
      setError('Enter a valid promo code.');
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
    <div className="space-y-6 animate-fade-up">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to tasks"
          className="min-h-[44px] min-w-[44px] rounded-xl bg-[#110E19] hairline-border flex items-center justify-center text-[#B4ABCA] hover:text-[#F6F4FA] cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <div className="text-xs text-[#B79CED] font-medium">Promo Code Task</div>
          <h1 className="text-2xl font-semibold text-[#F6F4FA]">Redeem Promo Code</h1>
        </div>
      </div>

      <Card variant="hero" className="p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-[#23163A] flex items-center justify-center text-[#F0D27D] shrink-0">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F6F4FA]">Enter Official Promo Code</h2>
            <p className="text-xs text-[#B4ABCA] mt-0.5 leading-relaxed">
              Codes are verified live against usage limits, expiry date, and one-time claim protection.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="ENTER PROMO CODE"
            autoCapitalize="characters"
            className="w-full min-h-[52px] px-4 rounded-xl bg-[#09060E] hairline-gold text-center font-mono text-lg font-semibold tracking-[0.14em] text-[#F0D27D] placeholder:text-[#6B6280]"
          />

          {error && (
            <div
              className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#2B1218] border border-[#F87171]/30 text-xs text-[#FCA5A5]"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#0F1F1D] border border-[#34D399]/30 text-xs text-[#34D399]"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Promo code <strong>{success.code}</strong> redeemed! +{formatCoins(success.rewardCoins)} coins credited to your wallet.
              </span>
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
            Confirm Promo Code
          </Button>
        </form>

        {telegramChannelLink && (
          <a
            href={telegramChannelLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#181324] hairline-border hover:border-[#B79CED]/45 text-sm font-medium text-[#B79CED] flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="h-4 w-4" />
            <span>Join Telegram Channel for New Codes</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </Card>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#F6F4FA]">Redeemed History</h2>
        {myRedemptions.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-5 w-5" />}
            title="No promo codes redeemed yet"
            description="Codes you redeem will be recorded here automatically."
          />
        ) : (
          <div className="rounded-2xl luxury-surface divide-y divide-white/[0.06] overflow-hidden">
            {myRedemptions.map((rec) => (
              <div key={rec.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-sm font-semibold text-[#F6F4FA]">{rec.code}</div>
                  <div className="text-xs text-[#867D9B]">{formatRelativeDate(rec.redeemedAt)}</div>
                </div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#34D399]">
                  +{formatCoins(rec.rewardCoins)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
