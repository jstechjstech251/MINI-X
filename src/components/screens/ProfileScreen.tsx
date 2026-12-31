import React, { useState } from 'react';
import {
  Bell,
  ChevronRight,
  Coins,
  Crown,
  FileText,
  Gift,
  Headphones,
  Info,
  LayoutDashboard,
  LogOut,
  Pencil,
  Receipt,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { isAuthorizedAdminEmail } from '../../firebase/config';
import { formatCoins } from '../../services/currency';
import type { MiniXState, UserScreenId } from '../../types/models';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

interface ProfileScreenProps {
  state: MiniXState;
  onNavigate: (screen: UserScreenId) => void;
  onOpenAdmin: () => void;
  onUpdateDisplayName: (newName: string) => Promise<void>;
  onTogglePreference: (
    key: 'notificationsEnabled' | 'payoutAlertsEnabled' | 'biometricLockEnabled',
  ) => void;
  onSignOut: () => void;
}

type InfoModalType = 'support' | 'privacy' | 'terms' | 'about' | 'prefs' | null;

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  state,
  onNavigate,
  onOpenAdmin,
  onUpdateDisplayName,
  onTogglePreference,
  onSignOut,
}) => {
  const { user, wallet, referrals, redemptionRequests, notifications, taskSettings, firebaseStatus } = state;
  const unread = notifications.filter((n) => !n.isRead).length;
  const showAdminOption = isAuthorizedAdminEmail(user.email);

  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState(user.displayName);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);

  const initials =
    user.displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'MX';

  const handleSaveName = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = nameInput.trim();
    if (!clean) {
      setNameError('Please enter a valid display name.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    try {
      await onUpdateDisplayName(clean);
      setEditOpen(false);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Unable to update name.');
    } finally {
      setSavingName(false);
    }
  };

  const redeemedCount = redemptionRequests.filter((r) => r.status === 'approved').length;

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-up">
      {/* Profile Hero Header */}
      <div className="rounded-3xl p-4 sm:p-6 bg-gradient-to-br from-[#34166D]/90 via-[#1A0D38]/95 to-[#100822]/95 border border-purple-400/35 shadow-[0_14px_34px_-16px_rgba(124,42,232,0.6)]">
        <div className="flex items-center gap-3.5 sm:gap-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-full object-cover border-2 border-[#C084FC] shadow-[0_0_24px_rgba(192,132,252,0.4)] shrink-0"
            />
          ) : (
            <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-gradient-to-br from-[#7C2AE8] to-[#291552] border-2 border-[#F5B727]/80 flex items-center justify-center font-display text-xl font-bold text-[#FFE066] shrink-0">
              {initials}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl font-bold text-white truncate">
              {user.displayName}
            </h1>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-[#FFE066] font-mono tabular-nums">
              <Crown className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{user.referralCode}</span>
            </div>
            <p className="text-[11px] text-[#C3B8DE] truncate mt-0.5">{user.email}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setNameInput(user.displayName);
              setNameError(null);
              setEditOpen(true);
            }}
            className="min-h-[38px] px-3.5 rounded-full bg-gradient-to-r from-[#5B21B6] to-[#7C2AE8] border border-purple-300/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* 3-Column Stat Bar */}
      <div className="rounded-2xl p-4 purple-card-surface grid grid-cols-3 divide-x divide-purple-400/20">
        <div className="flex items-center justify-center gap-2 px-2">
          <Coins className="h-5 w-5 text-[#FFE066] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-white leading-tight truncate">
              {formatCoins(wallet.availableCoins)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#C3B8DE] truncate">Total Coins</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 px-2">
          <Gift className="h-5 w-5 text-[#FBBF24] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-white leading-tight">
              {redeemedCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#C3B8DE] truncate">Redeemed</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 px-2">
          <Users className="h-5 w-5 text-[#60A5FA] shrink-0" />
          <div className="min-w-0">
            <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-white leading-tight">
              {referrals.length}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#C3B8DE] truncate">Referrals</div>
          </div>
        </div>
      </div>

      {/* Admin Panel entry — STRICTLY visible ONLY for jsbhaijsbhai8@gmail.com */}
      {showAdminOption && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="w-full rounded-2xl p-4 bg-gradient-to-r from-[#3F2A08]/90 to-[#201242]/95 border border-[#F5B727]/55 flex items-center justify-between gap-3 text-left hover:brightness-110 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-10 w-10 rounded-xl gold-gradient-bg flex items-center justify-center text-[#1A0D02] shrink-0">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#FFE066]">Admin Panel</div>
              <div className="text-xs text-[#E9D5FF] truncate">
                Manage tasks, live replies, timers & payouts
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#FFE066] shrink-0" />
        </button>
      )}

      {/* Clean Menu List matching Reference Screenshot */}
      <div className="rounded-2xl purple-card-surface divide-y divide-purple-400/15 overflow-hidden">
        {[
          {
            label: 'My Transactions',
            icon: Receipt,
            tint: 'text-[#34D399] bg-emerald-500/15',
            onClick: () => onNavigate('wallet'),
          },
          {
            label: 'Redeem History',
            icon: Gift,
            tint: 'text-[#FB923C] bg-orange-500/15',
            onClick: () => onNavigate('redeem'),
          },
          {
            label: unread > 0 ? `Notifications (${unread} new)` : 'Notifications',
            icon: Bell,
            tint: 'text-[#C084FC] bg-purple-500/15',
            onClick: () => onNavigate('notifications'),
          },
          {
            label: 'Help & Support',
            icon: Headphones,
            tint: 'text-[#38BDF8] bg-sky-500/15',
            onClick: () => setInfoModal('support'),
          },
          {
            label: 'Privacy Policy',
            icon: Shield,
            tint: 'text-[#60A5FA] bg-blue-500/15',
            onClick: () => setInfoModal('privacy'),
          },
          {
            label: 'Terms & Conditions',
            icon: FileText,
            tint: 'text-[#FDE68A] bg-amber-500/15',
            onClick: () => setInfoModal('terms'),
          },
          {
            label: 'About MINI X',
            icon: Info,
            tint: 'text-[#FBBF24] bg-yellow-500/15',
            onClick: () => setInfoModal('about'),
          },
          {
            label: 'Preferences',
            icon: Settings,
            tint: 'text-[#C4A8FF] bg-indigo-500/15',
            onClick: () => setInfoModal('prefs'),
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${item.tint}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                <span className="text-sm font-semibold text-[#F8F6FC] truncate">{item.label}</span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#C4A8FF] shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Red Logout Button */}
      <button
        type="button"
        onClick={onSignOut}
        className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#B91C1C] border border-red-400/40 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_-12px_rgba(220,38,38,0.75)] hover:brightness-110 transition-all cursor-pointer"
      >
        <LogOut className="h-4 w-4" />
        <span>Logout</span>
      </button>

      {/* Edit Profile Dialog */}
      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Profile"
        subtitle="Update your display name synced to your MINI X account."
      >
        <form onSubmit={handleSaveName} className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-[#C3B8DE] mb-1.5">
              Display Name
            </label>
            <textarea
              id="profile-name"
              rows={1}
              maxLength={60}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value.replace(/[\r\n]+/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              autoCapitalize="words"
              enterKeyHint="done"
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[22px] text-white focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
            />
          </div>
          {nameError && <p className="text-xs text-[#FCA5A5]">{nameError}</p>}
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" fullWidth onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth isLoading={savingName}>
              Save
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Info / Support / Preferences Dialog */}
      <Dialog
        open={infoModal !== null}
        onClose={() => setInfoModal(null)}
        title={
          infoModal === 'support'
            ? 'Help & Support'
            : infoModal === 'privacy'
              ? 'Privacy Policy'
              : infoModal === 'terms'
                ? 'Terms & Conditions'
                : infoModal === 'about'
                  ? 'About MINI X'
                  : 'Preferences'
        }
      >
        {infoModal === 'support' && (
          <div className="space-y-3 text-xs text-[#C3B8DE] leading-relaxed">
            <p>
              For assistance with live WB/TG tasks, pending approvals, or payouts, reach out through our official Telegram channel.
            </p>
            {taskSettings.telegramChannelLink && (
              <a
                href={taskSettings.telegramChannelLink}
                target="_blank"
                rel="noreferrer"
                className="block w-full text-center min-h-[44px] leading-[44px] rounded-xl violet-cta-bg text-white font-semibold"
              >
                Open Official Telegram
              </a>
            )}
          </div>
        )}

        {infoModal === 'privacy' && (
          <div className="space-y-2.5 text-xs text-[#C3B8DE] leading-relaxed">
            <p>
              MINI X stores only essential account details (Google display name, email, task submissions, and payout requests) securely in Firebase.
            </p>
            <p>
              Your wallet ledger and redemption requests are private to your account and authorized administration only.
            </p>
          </div>
        )}

        {infoModal === 'terms' && (
          <div className="space-y-2.5 text-xs text-[#C3B8DE] leading-relaxed">
            <p>
              Rewards are credited strictly after verification of valid task submissions. Duplicate, abusive, or invalid entries may be rejected.
            </p>
            <p>
              Minimum redemption is ₹10 (20.00 coins). Custom UPI withdrawal amounts must be ₹10 or higher.
            </p>
          </div>
        )}

        {infoModal === 'about' && (
          <div className="space-y-2.5 text-xs text-[#C3B8DE] leading-relaxed">
            <p className="text-sm font-bold text-[#FFE066]">MINI X — Mini Rewards. Big Experience.</p>
            <p>
              Complete daily check-ins, live WB & TG reply tasks, app offers, and official promo codes to earn fractional coins redeemable via UPI, Redeem Codes, Amazon, and Flipkart gift cards.
            </p>
            <p className="text-[#8E82AA]">Cloud sync project: {firebaseStatus.projectId}</p>
          </div>
        )}

        {infoModal === 'prefs' && (
          <div className="divide-y divide-white/[0.08]">
            {[
              {
                key: 'notificationsEnabled' as const,
                title: 'Task & Reward Alerts',
                desc: 'Get notified when new coin tasks launch.',
              },
              {
                key: 'payoutAlertsEnabled' as const,
                title: 'Payout Updates',
                desc: 'Notify when withdrawal requests update.',
              },
              {
                key: 'biometricLockEnabled' as const,
                title: 'Confirm Before Redeem',
                desc: 'Extra confirmation prompt on withdrawals.',
              },
            ].map((pref) => {
              const enabled = user[pref.key];
              return (
                <div
                  key={pref.key}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F8F6FC]">{pref.title}</div>
                    <div className="text-xs text-[#8E82AA] mt-0.5">{pref.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={pref.title}
                    onClick={() => onTogglePreference(pref.key)}
                    className={`relative h-7 w-12 rounded-full transition-colors cursor-pointer shrink-0 ${
                      enabled ? 'bg-[#F5B727]' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#07040F] transition-transform duration-150 ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Dialog>
    </div>
  );
};
