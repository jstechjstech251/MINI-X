import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Coins,
  MessageSquare,
  Send,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';
import { formatCoins, formatInr, formatRelativeDate } from '../../services/currency';
import { getTodayIstKey } from '../../services/schedule';
import type { AdminSectionId, MiniXState, UserProfile, WalletSummary } from '../../types/models';
import { Button } from '../ui/Button';

export function isUserOnlineNow(user: Pick<UserProfile, 'isOnline' | 'lastActiveAt'>, nowMs = Date.now()): boolean {
  if (!user.lastActiveAt || user.isOnline === false) return false;
  const ts = new Date(user.lastActiveAt).getTime();
  if (Number.isNaN(ts)) return false;
  return nowMs - ts <= 2 * 60 * 1000;
}

interface AdminLiveDataSectionProps {
  state: MiniXState;
  onJumpSection: (section: AdminSectionId) => void;
  onMessageUser: (uid: string) => void;
  onInitDefaults: () => Promise<void>;
}

export const AdminLiveDataSection: React.FC<AdminLiveDataSectionProps> = ({
  state,
  onJumpSection,
  onMessageUser,
  onInitDefaults,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const todayIst = getTodayIstKey(new Date(nowMs));

  const analytics = useMemo(() => {
    const users = state.allUsers;
    const onlineUsers: Array<UserProfile & WalletSummary> = [];
    let totalHeldCoins = 0;
    let totalEarnedCoins = 0;
    let totalRedeemedCoins = 0;
    let todayCheckIns = 0;

    for (const u of users) {
      if (isUserOnlineNow(u, nowMs)) onlineUsers.push(u);
      totalHeldCoins += Number(u.availableCoins || 0);
      totalEarnedCoins += Number(u.lifetimeEarnedCoins || 0);
      totalRedeemedCoins += Number(u.lifetimeRedeemedCoins || 0);
      if (u.lastCheckInDate === todayIst) todayCheckIns += 1;
    }

    const activeWb = state.liveSessions.filter((s) => s.category === 'wb' && s.status === 'active').length;
    const activeTg = state.liveSessions.filter((s) => s.category === 'tg' && s.status === 'active').length;
    const pendingSubs = state.submissions.filter((s) => s.status === 'pending').length;
    const approvedSubs = state.submissions.filter((s) => s.status === 'approved').length;
    const pendingPayouts = state.redemptionRequests.filter((r) => r.status === 'pending');
    const pendingPayoutInr = pendingPayouts.reduce((sum, r) => sum + Number(r.amountInr || 0), 0);
    const totalPromoClaims = state.promoCodes.reduce((sum, p) => sum + Number(p.usedCount || 0), 0);
    const totalReferrals = state.allReferrals.length;
    const verifiedReferrals = state.allReferrals.filter((r) => r.status === 'qualified').length;

    return {
      totalUsers: users.length,
      onlineUsers,
      totalHeldCoins,
      totalEarnedCoins,
      totalRedeemedCoins,
      todayCheckIns,
      activeWb,
      activeTg,
      pendingSubs,
      approvedSubs,
      pendingPayoutCount: pendingPayouts.length,
      pendingPayoutInr,
      totalPromoClaims,
      totalReferrals,
      verifiedReferrals,
    };
  }, [state, nowMs, todayIst]);

  const kpiCards = [
    {
      label: 'Total Users',
      value: String(analytics.totalUsers),
      sub: `${analytics.todayCheckIns} checked in today`,
      icon: Users,
      accent: 'text-[#60A5FA]',
      bg: 'from-[#1B2B65]/85 to-[#120B2A]/95 border-blue-400/35',
      onClick: () => onJumpSection('users'),
    },
    {
      label: 'Online Now',
      value: String(analytics.onlineUsers.length),
      sub: 'Active in last 2 min',
      icon: Activity,
      accent: 'text-[#34D399]',
      bg: 'from-[#0E3126]/85 to-[#120B2A]/95 border-emerald-400/40',
      pulse: true,
      onClick: () => onJumpSection('users'),
    },
    {
      label: 'WB / TG Live',
      value: `${analytics.activeWb} / ${analytics.activeTg}`,
      sub: 'Active 5-step sessions',
      icon: MessageSquare,
      accent: 'text-[#C084FC]',
      bg: 'from-[#34166D]/85 to-[#140A2E]/95 border-purple-400/35',
      onClick: () => onJumpSection('wb_tasks'),
    },
    {
      label: 'Pending Payouts',
      value: String(analytics.pendingPayoutCount),
      sub: `${formatInr(analytics.pendingPayoutInr)} queued`,
      icon: WalletCards,
      accent: 'text-[#FFE066]',
      bg: 'from-[#44300A]/85 to-[#160D28]/95 border-[#F5B727]/45',
      onClick: () => onJumpSection('payouts'),
    },
    {
      label: 'Coins Held',
      value: formatCoins(analytics.totalHeldCoins),
      sub: `${formatInr(analytics.totalHeldCoins / Math.max(0.1, state.config.coinsPerInr))} value`,
      icon: Coins,
      accent: 'text-[#FFE066]',
      bg: 'from-[#3A280A]/80 to-[#140B26]/95 border-[#F5B727]/35',
      onClick: () => onJumpSection('users'),
    },
    {
      label: 'Total Earned',
      value: formatCoins(analytics.totalEarnedCoins),
      sub: `${formatCoins(analytics.totalRedeemedCoins)} redeemed`,
      icon: TrendingUp,
      accent: 'text-[#34D399]',
      bg: 'from-[#102928]/80 to-[#130B28]/95 border-emerald-400/25',
      onClick: () => onJumpSection('approved_tasks'),
    },
    {
      label: 'Task Approvals',
      value: String(analytics.pendingSubs),
      sub: `${analytics.approvedSubs} approved total`,
      icon: CheckCircle2,
      accent: 'text-[#FBBF24]',
      bg: 'from-[#311F16]/80 to-[#130B28]/95 border-amber-400/30',
      onClick: () => onJumpSection('pending_approvals'),
    },
    {
      label: 'Referrals',
      value: String(analytics.totalReferrals),
      sub: `${analytics.verifiedReferrals} verified · ${analytics.totalPromoClaims} promo claims`,
      icon: Ticket,
      accent: 'text-[#F472B6]',
      bg: 'from-[#3C1449]/80 to-[#130B28]/95 border-pink-400/30',
      onClick: () => onJumpSection('users'),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#34D399] mb-1">
            <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse shadow-[0_0_8px_#34D399]" />
            <span>LIVE DATA SYNC</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Live Operations Overview</h1>
          <p className="text-xs sm:text-sm text-[#C3B8DE] mt-0.5">
            Real-time users, active online presence, tasks, coins, referrals & payouts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onJumpSection('notifications')}
            leftIcon={<Bell className="h-4 w-4 text-[#FFE066]" />}
          >
            Send Notification
          </Button>
          {state.tasks.length === 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={onInitDefaults}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              Initialize Starter Tasks
            </Button>
          )}
        </div>
      </div>

      {/* 8 Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className={`rounded-2xl p-4 bg-gradient-to-br ${card.bg} border text-left hover:brightness-110 transition-all cursor-pointer space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#C3B8DE] truncate">{card.label}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {card.pulse && (
                    <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
                  )}
                  <Icon className={`h-4 w-4 ${card.accent}`} />
                </div>
              </div>
              <div className={`font-mono tabular-nums text-2xl sm:text-3xl font-bold ${card.accent}`}>
                {card.value}
              </div>
              <div className="text-[11px] text-[#9A82CC] truncate">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Online Users Live List */}
      <section className="rounded-3xl p-5 purple-card-surface space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-[#34D399] animate-pulse shadow-[0_0_12px_#34D399]" />
            <h2 className="text-base sm:text-lg font-bold text-white">
              Online Users Right Now ({analytics.onlineUsers.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onJumpSection('users')}
            className="text-xs font-semibold text-[#FFE066] hover:underline cursor-pointer"
          >
            View All Members
          </button>
        </div>

        {analytics.onlineUsers.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#C3B8DE] py-4 text-center rounded-2xl bg-[#0D061C] border border-white/10">
            No members currently active in the last 2 minutes. Active sessions appear here live.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {analytics.onlineUsers.map((u) => (
              <div
                key={u.uid}
                className="rounded-2xl p-3.5 bg-[#0F0822] border border-emerald-400/30 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#34D399] shrink-0" />
                    <span className="text-sm font-bold text-white truncate">{u.displayName}</span>
                  </div>
                  <div className="text-[11px] text-[#9A82CC] truncate mt-0.5">{u.email}</div>
                  <div className="text-[10px] font-mono tabular-nums text-[#FFE066] mt-1">
                    {formatCoins(u.availableCoins)} coins · Active{' '}
                    {u.lastActiveAt ? formatRelativeDate(u.lastActiveAt) : 'now'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onMessageUser(u.uid)}
                  title="Send notification"
                  className="h-9 w-9 rounded-xl bg-[#2B145B] border border-purple-300/35 flex items-center justify-center text-[#FFE066] hover:bg-[#4C1D95] cursor-pointer shrink-0"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onJumpSection('wb_tasks')}
          className="rounded-2xl p-4 bg-[#1C103A] border border-purple-400/30 hover:border-[#C084FC] text-left cursor-pointer"
        >
          <MessageSquare className="h-5 w-5 text-[#C084FC]" />
          <div className="mt-2 text-sm font-bold text-white">WB Live Queue</div>
          <div className="text-xs text-[#9A82CC] font-mono">{analytics.activeWb} waiting</div>
        </button>
        <button
          type="button"
          onClick={() => onJumpSection('tg_tasks')}
          className="rounded-2xl p-4 bg-[#17194A] border border-blue-400/30 hover:border-[#38BDF8] text-left cursor-pointer"
        >
          <Send className="h-5 w-5 text-[#38BDF8]" />
          <div className="mt-2 text-sm font-bold text-white">TG Live Queue</div>
          <div className="text-xs text-[#9A82CC] font-mono">{analytics.activeTg} waiting</div>
        </button>
        <button
          type="button"
          onClick={() => onJumpSection('daily_bonus')}
          className="rounded-2xl p-4 bg-[#2A1D12] border border-[#F5B727]/35 hover:border-[#F5B727] text-left cursor-pointer"
        >
          <CalendarCheck className="h-5 w-5 text-[#FFE066]" />
          <div className="mt-2 text-sm font-bold text-white">Today Check-Ins</div>
          <div className="text-xs text-[#9A82CC] font-mono">{analytics.todayCheckIns} claimed</div>
        </button>
        <button
          type="button"
          onClick={() => onJumpSection('notifications')}
          className="rounded-2xl p-4 bg-[#2B123F] border border-pink-400/35 hover:border-[#F472B6] text-left cursor-pointer"
        >
          <Bell className="h-5 w-5 text-[#F472B6]" />
          <div className="mt-2 text-sm font-bold text-white">Broadcast Msg</div>
          <div className="text-xs text-[#9A82CC]">10 quick templates</div>
        </button>
      </div>
    </div>
  );
};
