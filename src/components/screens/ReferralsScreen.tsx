import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  Gift,
  Link2,
  Share2,
  Ticket,
  Users,
} from 'lucide-react';
import { buildReferralShareMessage } from '../../data/seedConfig';
import { formatCoins } from '../../services/currency';
import { normalizeStartUrl } from '../../services/externalLinks';
import { openExternalUrlNative } from '../../services/nativeAppService';
import type { MiniXState } from '../../types/models';
import { EmptyState } from '../ui/StateViews';

interface ReferralsScreenProps {
  state: MiniXState;
  onBack: () => void;
  onApplyReferralCode: (code: string) => Promise<{ referrerName: string; code: string }>;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

export const ReferralsScreen: React.FC<ReferralsScreenProps> = ({
  state,
  onBack,
  onApplyReferralCode,
  onNotify,
}) => {
  const { user, config, referrals } = state;
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [appliedInfo, setAppliedInfo] = useState<{ referrerName: string; code: string } | null>(
    null,
  );

  // Auto-prefill referral code if opened via ?ref=CODE link
  useEffect(() => {
    if (user.referredByCode) return;
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam) {
        const clean = refParam.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (clean && clean !== user.referralCode.toUpperCase()) {
          setCodeInput(clean);
        }
      }
    } catch {
      // ignore URL parse issues
    }
  }, [user.referralCode, user.referredByCode]);

  const fallbackReferralLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}?ref=${encodeURIComponent(user.referralCode)}`
      : `https://minix.app?ref=${encodeURIComponent(user.referralCode)}`;

  const adminStoreLink = normalizeStartUrl(state.taskSettings.referralDownloadUrl);
  const referralLink = adminStoreLink || fallbackReferralLink;
  const inviteMessage = buildReferralShareMessage({
    referralCode: user.referralCode,
    downloadUrl: referralLink,
    customMessage: state.taskSettings.referralShareMessage,
  });

  const totalReferrals = referrals.length;
  const successfulReferrals = referrals.filter(
    (r) => r.status === 'qualified',
  ).length;
  const totalEarned = referrals.reduce(
    (sum, r) => (r.status === 'qualified' ? sum + Number(r.rewardCoins || 0) : sum),
    0,
  );

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(user.referralCode);
      setCopiedCode(true);
      onNotify('Referral code copied!', 'success');
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify(`Your referral code is ${user.referralCode}`, 'info');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopiedLink(true);
      onNotify(
        adminStoreLink ? 'App download link copied!' : 'Referral link copied!',
        'success',
      );
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onNotify('Unable to copy link — share your code instead.', 'info');
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(inviteMessage);
      setCopiedMessage(true);
      onNotify('Invite message, code & link copied!', 'success');
      window.setTimeout(() => setCopiedMessage(false), 1800);
    } catch {
      onNotify('Unable to copy message — please copy manually.', 'info');
    }
  };

  const handleOpenDownloadLink = async () => {
    if (!referralLink) return;
    await openExternalUrlNative(referralLink);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join MINI X', text: inviteMessage });
        return;
      } catch {
        // user dismissed
      }
    }
    await handleCopyMessage();
  };

  const handleApplySubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setApplyError(null);
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleaned.length < 3) {
      setApplyError('Please enter a valid referral code (example: MX-ABC123).');
      return;
    }
    if (cleaned === user.referralCode.trim().toUpperCase()) {
      setApplyError('You cannot enter your own referral code.');
      return;
    }
    setApplying(true);
    try {
      const result = await onApplyReferralCode(cleaned);
      setAppliedInfo(result);
      setCodeInput('');
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Unable to apply referral code.');
    } finally {
      setApplying(false);
    }
  };

  const alreadyReferredCode = user.referredByCode || appliedInfo?.code || '';

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="h-11 w-11 rounded-full bg-[#24134A]/90 border border-purple-400/35 flex items-center justify-center text-[#F8F6FC] hover:border-[#F5B727]/60 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8F6FC] truncate">
            Refer & Earn
          </h1>
        </div>
        <button
          type="button"
          onClick={handleShare}
          aria-label="Share referral invite"
          className="h-11 w-11 rounded-full bg-[#24134A]/90 border border-purple-400/35 flex items-center justify-center text-[#F8F6FC] hover:border-[#F5B727]/60 cursor-pointer shrink-0"
        >
          <Share2 className="h-5 w-5" />
        </button>
      </div>

      {/* Hero Invite Banner with Dashed Gold Code Box */}
      <div className="relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#4C1D95] via-[#2B125E] to-[#14092E] border border-purple-400/40">
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">
              Invite Friends
              <span className="block text-[#FFE066]">& Earn More Coins!</span>
            </h2>
            <p className="text-xs text-[#C3B8DE] pt-1">
              Earn <span className="font-bold text-[#FFE066]">+{formatCoins(config.referralBonusCoins)} coins</span> when your friend completes <span className="font-bold text-white">5 WB tasks</span>. New users get <span className="font-bold text-[#34D399]">+1.00</span> sign-up bonus!
            </p>
          </div>
          <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl gold-gradient-bg flex items-center justify-center text-[#1A0D02] shadow-[0_0_26px_rgba(245,183,39,0.5)] shrink-0">
            <Gift className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>
        </div>

        <div className="relative z-10 mt-5">
          <div className="text-xs font-medium text-[#E9D5FF] mb-2">Your Referral Code</div>
          <div className="rounded-2xl bg-[#110824]/90 border-2 border-dashed border-[#F5B727]/80 px-4 py-3 flex items-center justify-between gap-3">
            <span className="font-mono tabular-nums text-lg sm:text-2xl font-bold tracking-[0.14em] text-[#FFE066] truncate">
              {user.referralCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label="Copy referral code"
              className="h-10 w-10 rounded-xl bg-[#3B1980] border border-purple-300/40 flex items-center justify-center text-white hover:bg-[#5B21B6] cursor-pointer shrink-0"
            >
              {copiedCode ? (
                <Check className="h-4 w-4 text-[#34D399]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Dual Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-[48px] px-3 rounded-2xl violet-cta-bg text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
        >
          {copiedLink ? <Check className="h-4 w-4 text-[#86EFAC]" /> : <Link2 className="h-4 w-4" />}
          <span className="whitespace-nowrap">{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="min-h-[48px] px-3 rounded-2xl gold-gradient-bg text-[#1A0D02] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_22px_-8px_rgba(245,183,39,0.7)] hover:brightness-105 transition-all cursor-pointer"
        >
          <Share2 className="h-4 w-4" />
          <span className="whitespace-nowrap">Share Now</span>
        </button>
      </div>

      {/* Professional Invite Message Preview + Direct Store Link */}
      <div className="rounded-3xl p-4 sm:p-5 purple-card-surface space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#FFE066]">
            Invite Message Preview
          </div>
          <button
            type="button"
            onClick={handleCopyMessage}
            className="min-h-[32px] px-3 rounded-full bg-[#3B1980] border border-purple-300/35 text-[11px] font-semibold text-white inline-flex items-center gap-1.5 hover:bg-[#5B21B6] transition-colors cursor-pointer shrink-0"
          >
            {copiedMessage ? (
              <Check className="h-3.5 w-3.5 text-[#34D399]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedMessage ? 'Copied' : 'Copy Message'}</span>
          </button>
        </div>

        <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[#E9D5FF] bg-[#0D061C] border border-purple-400/25 rounded-2xl p-3.5">
          {inviteMessage}
        </pre>

        <button
          type="button"
          onClick={handleOpenDownloadLink}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#190D35] border border-[#F5B727]/40 flex items-center justify-between gap-2 text-left hover:border-[#F5B727] transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#FFE066]">
              {adminStoreLink ? 'Official App Download Link' : 'Invite Link'}
            </div>
            <div className="text-xs text-[#F8F6FC] truncate">{referralLink}</div>
          </div>
          <ExternalLink className="h-4 w-4 text-[#FFE066] shrink-0" />
        </button>
      </div>

      {/* Enter a Friend's Referral Code Card */}
      {alreadyReferredCode ? (
        <div className="rounded-2xl p-4 bg-gradient-to-r from-[#0F2A22]/95 to-[#132234]/95 border border-[#34D399]/40 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-[#10B981]/20 flex items-center justify-center text-[#34D399] shrink-0">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-white">Referral Code Applied</div>
            <div className="text-xs text-[#C3B8DE] mt-0.5 truncate">
              Linked to code{' '}
              <span className="font-mono font-bold text-[#FFE066]">{alreadyReferredCode}</span>
              {appliedInfo?.referrerName ? ` (${appliedInfo.referrerName})` : ''}
            </div>
            <div className="text-[11px] text-[#6EE7B7] mt-1 font-medium">
              Your WB Tasks: {Math.min(5, Number(user.wbCompletedCount || 0))}/5
              {Number(user.wbCompletedCount || 0) >= 5
                ? ' · Referral reward unlocked!'
                : ' · Complete 5 WB tasks to unlock your friend’s bonus'}
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleApplySubmit}
          className="rounded-3xl p-4 sm:p-5 purple-card-surface space-y-3"
          noValidate
        >
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#3B1980] border border-purple-300/35 flex items-center justify-center text-[#FFE066] shrink-0">
              <Ticket className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                Have a Referral Code?
              </h2>
              <p className="text-[11px] text-[#C3B8DE]">
                Enter your friend's code once to link your invite.
              </p>
            </div>
          </div>

          <div className="flex gap-2.5">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40));
                setApplyError(null);
              }}
              placeholder="Enter code (e.g. MX-ABC123)"
              aria-label="Enter friend referral code"
              className="flex-1 min-w-0 min-h-[48px] px-4 rounded-xl bg-[#0D061C] border border-purple-400/35 font-mono text-sm font-bold uppercase tracking-wider text-white placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[#7E739B] focus:border-[#F5B727]"
            />
            <button
              type="submit"
              disabled={applying || codeInput.trim().length < 3}
              className="min-h-[48px] px-5 rounded-xl gold-gradient-bg text-[#1A0D02] font-bold text-sm hover:brightness-105 transition-all cursor-pointer shrink-0 disabled:opacity-50"
            >
              {applying ? 'Applying…' : 'Apply'}
            </button>
          </div>

          {applyError && (
            <div
              className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[#2E121C] border border-[#F87171]/35 text-xs text-[#FCA5A5]"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{applyError}</span>
            </div>
          )}
        </form>
      )}

      {/* Referral Stats (Honest live counts) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#FFE066]" />
          <h2 className="text-base font-bold text-[#F8F6FC]">Your Referral Stats</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-2xl p-3.5 purple-card-surface text-center space-y-1">
            <Users className="h-5 w-5 text-[#60A5FA] mx-auto" />
            <div className="font-mono tabular-nums text-xl font-bold text-white">
              {totalReferrals}
            </div>
            <div className="text-[11px] text-[#C3B8DE] leading-tight">Total Friends</div>
          </div>

          <div className="rounded-2xl p-3.5 purple-card-surface text-center space-y-1">
            <Clock className="h-5 w-5 text-[#FBBF24] mx-auto" />
            <div className="font-mono tabular-nums text-xl font-bold text-[#FBBF24]">
              {totalReferrals - successfulReferrals}
            </div>
            <div className="text-[11px] text-[#C3B8DE] leading-tight">Pending</div>
          </div>

          <div className="rounded-2xl p-3.5 purple-card-surface text-center space-y-1">
            <CheckCircle2 className="h-5 w-5 text-[#34D399] mx-auto" />
            <div className="font-mono tabular-nums text-xl font-bold text-[#34D399]">
              {successfulReferrals}
            </div>
            <div className="text-[11px] text-[#C3B8DE] leading-tight">Approved</div>
          </div>

          <div className="rounded-2xl p-3.5 purple-card-surface text-center space-y-1">
            <Coins className="h-5 w-5 text-[#FFE066] mx-auto" />
            <div className="font-mono tabular-nums text-xl font-bold text-[#FFE066]">
              +{formatCoins(totalEarned)}
            </div>
            <div className="text-[11px] text-[#C3B8DE] leading-tight">Earned</div>
          </div>
        </div>
      </section>

      {/* Referral Reward History (Zero fake data) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#FFE066]">Your Invited Friends</h2>
          <span className="text-xs text-[#8E82AA] font-mono tabular-nums">
            {referrals.length} record{referrals.length === 1 ? '' : 's'}
          </span>
        </div>

        {referrals.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No referrals recorded yet"
            description="Share your referral code or link. When a friend joins, their ID will show here as Pending until they complete 5 WB tasks."
            actionLabel="Share Invite Code"
            onAction={handleShare}
          />
        ) : (
          <div className="space-y-2.5">
            {referrals.map((ref) => {
              const isApproved = ref.status === 'qualified';
              const done = Number(ref.wbTasksCompleted || 0);
              const req = Number(ref.wbTasksRequired || 5);
              const pct = isApproved ? 100 : Math.min(100, Math.round((done / req) * 100));
              const friendIdDisplay =
                ref.friendReferralCode || (ref.friendUid ? ref.friendUid.slice(0, 8) : '');
              const bonusPreview = isApproved
                ? Number(ref.rewardCoins || 0)
                : Number(config.referralBonusCoins || ref.rewardCoins || 0);

              return (
                <div
                  key={ref.id}
                  className="px-4 py-3.5 rounded-2xl bg-[#1C103A]/90 border border-purple-400/25 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-[#3B1980] flex items-center justify-center text-sm font-bold text-[#FFE066] shrink-0">
                        {ref.friendName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {ref.friendName}
                        </div>
                        {friendIdDisplay && (
                          <div className="text-[11px] font-mono text-[#FFE066] truncate">
                            Friend ID: {friendIdDisplay}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                          isApproved
                            ? 'bg-[#10B981]/20 text-[#34D399]'
                            : 'bg-[#F59E0B]/20 text-[#FBBF24]'
                        }`}
                      >
                        {isApproved ? 'Approved' : 'Pending'}
                      </span>
                      <div
                        className={`font-mono tabular-nums text-xs font-bold ${
                          isApproved ? 'text-[#34D399]' : 'text-[#C3B8DE]'
                        }`}
                      >
                        {isApproved
                          ? `+${formatCoins(bonusPreview)} Coins`
                          : `Unlock +${formatCoins(bonusPreview)}`}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#C3B8DE]">
                        {isApproved
                          ? '5/5 WB Tasks Completed · Reward Credited'
                          : `WB Tasks Progress (${Math.min(done, req)}/${req})`}
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          isApproved ? 'text-[#34D399]' : 'text-[#FFE066]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#0D061C] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isApproved ? 'bg-[#34D399]' : 'bg-[#F5B727]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
