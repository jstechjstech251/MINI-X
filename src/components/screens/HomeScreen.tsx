import React, { useEffect, useState } from 'react';
import {
  Bell,
  CalendarCheck,
  Check,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  Headphones,
  ListChecks,
  Mail,
  Megaphone,
  Play,
  Send,
  Users,
} from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import {
  coinsToInr,
  formatCoins,
  formatInr,
  getRedeemProgress,
  subtractCoins,
} from '../../services/currency';
import { evaluateScheduleWindow, getTodayIstKey } from '../../services/schedule';
import type { MiniXState, RewardTask, UserScreenId } from '../../types/models';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

interface HomeScreenProps {
  state: MiniXState;
  onNavigate: (screen: UserScreenId) => void;
  onOpenTaskCategory: (category: 'wb' | 'tg' | 'app' | 'promo') => void;
  onDailyCheckIn: () => Promise<void>;
  onSelectTask: (task: RewardTask) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  state,
  onNavigate,
  onOpenTaskCategory,
  onDailyCheckIn,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const { user, wallet, config, taskSettings, tasks, notifications } = state;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const today = getTodayIstKey(now);
  const checkedInToday = user.lastCheckInDate === today;
  const dailyRewards = taskSettings.dailyBonus.rewards;
  const nextIdx = checkedInToday
    ? Math.max(0, (user.checkInStreak - 1) % dailyRewards.length)
    : user.checkInStreak % dailyRewards.length;
  const todayReward = dailyRewards[nextIdx] ?? 0.12;

  const wbStatus = evaluateScheduleWindow(taskSettings.wbSchedule, now);
  const tgStatus = evaluateScheduleWindow(taskSettings.tgSchedule, now);

  const inrEquivalent = coinsToInr(wallet.availableCoins, config.coinsPerInr);
  const redeemProgress = getRedeemProgress(wallet.availableCoins, config.minRedeemCoins);
  const remainingCoins = subtractCoins(config.minRedeemCoins, wallet.availableCoins);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const initials =
    user.displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'MX';

  const otherTasks = tasks.filter((t) => t.isActive && t.category === 'app').slice(0, 3);

  const handleCheckIn = async () => {
    if (checkedInToday || !taskSettings.dailyBonus.enabled) return;
    setDailyLoading(true);
    try {
      await onDailyCheckIn();
    } finally {
      setDailyLoading(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-up">
      {/* Top Brand + Bell Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-10 w-10 rounded-xl gold-gradient-bg flex items-center justify-center text-[#190D04] shadow-[0_0_20px_rgba(245,183,39,0.4)] shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg sm:text-xl font-bold leading-none gold-gradient-text tracking-wide">
              MINI X
            </div>
            <div className="text-[11px] text-[#C3B8DE] truncate mt-0.5">
              Mini Rewards. Big Experience.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          className="relative h-11 w-11 rounded-full bg-[#24134A]/90 border border-purple-400/35 flex items-center justify-center text-[#F8F6FC] hover:border-[#F5B727]/60 transition-colors cursor-pointer shrink-0"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white font-mono text-[10px] font-bold flex items-center justify-center shadow">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Greeting Member Card */}
      <button
        type="button"
        onClick={() => onNavigate('profile')}
        className="w-full rounded-2xl p-3.5 sm:p-4 bg-gradient-to-r from-[#2D1560]/95 via-[#22104B]/90 to-[#190B3A]/95 border border-purple-400/30 hover:border-[#F5B727]/50 flex items-center gap-3.5 text-left transition-colors cursor-pointer shadow-[0_10px_28px_-14px_rgba(124,42,232,0.55)]"
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName}
            referrerPolicy="no-referrer"
            className="h-12 w-12 sm:h-14 sm:w-14 rounded-full object-cover border-2 border-[#C084FC] shrink-0"
          />
        ) : (
          <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-gradient-to-br from-[#7C2AE8] to-[#291552] border-2 border-[#F5B727]/70 flex items-center justify-center font-display text-base font-bold text-[#FFE066] shrink-0">
            {initials}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-base sm:text-lg font-semibold text-[#F8F6FC] truncate">
            Hello, {user.displayName.split(' ')[0]}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#C3B8DE]">
            <span className="font-mono tabular-nums truncate">ID: {user.referralCode}</span>
            <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-[#7C2AE8] to-[#A855F7] text-[10px] font-semibold text-white uppercase tracking-wider">
              {user.tier}
            </span>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 text-[#C4A8FF] shrink-0" />
      </button>

      {/* 2-Column Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="rounded-2xl p-3.5 sm:p-4 gold-card-surface text-left flex items-center gap-3 cursor-pointer hover:brightness-110 transition-all min-w-0"
        >
          <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-full gold-gradient-bg flex items-center justify-center text-[#1B1002] shrink-0 shadow-[0_0_20px_rgba(245,183,39,0.45)]">
            <Coins className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-[#FFE6A3] truncate">
              Total Coins
            </div>
            <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white leading-tight truncate">
              {formatCoins(wallet.availableCoins)}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#F5C542]/90">
              {formatInr(inrEquivalent)}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('redeem')}
          className="rounded-2xl p-3.5 sm:p-4 purple-card-surface text-left flex flex-col justify-center cursor-pointer hover:border-[#F5B727]/50 transition-all min-w-0"
        >
          <div className="text-xs sm:text-sm font-bold text-[#F8F6FC] truncate">
            ₹{config.minRedeemInr} Redeem
          </div>
          <div className="text-[11px] sm:text-xs text-[#C3B8DE] mt-0.5 truncate">
            {remainingCoins > 0 ? (
              <>
                Need <span className="font-mono tabular-nums font-semibold text-[#FFE066]">{formatCoins(remainingCoins)}</span> Coins
              </>
            ) : (
              <span className="text-[#34D399] font-semibold">Unlocked — Redeem Now</span>
            )}
          </div>
          <div className="mt-2.5 h-2.5 w-full rounded-full bg-[#0C061B] border border-purple-400/25 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(4, redeemProgress)}%`,
                background: 'linear-gradient(90deg, #FFE066 0%, #F5B727 55%, #A855F7 100%)',
              }}
            />
          </div>
        </button>
      </div>

      {/* 4-Tile Action Grid */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setDailyModalOpen(true)}
          className="rounded-2xl py-3 px-1.5 sm:p-3.5 bg-gradient-to-b from-[#4C1D95]/90 to-[#24104A]/95 border border-purple-400/40 flex flex-col items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer min-h-[82px]"
        >
          <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-[#FFE066]">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-semibold text-[#F8F6FC] text-center leading-tight">
            Daily Bonus
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="rounded-2xl py-3 px-1.5 sm:p-3.5 bg-gradient-to-b from-[#5E4A16]/85 to-[#2B1F09]/95 border border-[#F5B727]/45 flex flex-col items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer min-h-[82px]"
        >
          <div className="h-10 w-10 rounded-xl bg-[#F5B727]/20 flex items-center justify-center text-[#34D399]">
            <ListChecks className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-semibold text-[#F8F6FC] text-center leading-tight">
            Tasks
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('referrals')}
          className="rounded-2xl py-3 px-1.5 sm:p-3.5 bg-gradient-to-b from-[#3B26A8]/90 to-[#1E125E]/95 border border-indigo-400/40 flex flex-col items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer min-h-[82px]"
        >
          <div className="h-10 w-10 rounded-xl bg-blue-400/15 flex items-center justify-center text-[#60A5FA]">
            <Users className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-semibold text-[#F8F6FC] text-center leading-tight">
            Refer & Earn
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSupportOpen(true)}
          className="rounded-2xl py-3 px-1.5 sm:p-3.5 bg-gradient-to-b from-[#1E3A8A]/85 to-[#111E4E]/95 border border-blue-400/40 flex flex-col items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer min-h-[82px]"
        >
          <div className="h-10 w-10 rounded-xl bg-sky-400/15 flex items-center justify-center text-[#7DD3FC]">
            <Headphones className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-semibold text-[#F8F6FC] text-center leading-tight">
            Support
          </span>
        </button>
      </div>

      {/* Hero Promo Banner: Complete Tasks / Get Free Coins */}
      <div className="relative overflow-hidden rounded-2xl p-4 sm:p-5 border border-[#C084FC]/45 bg-gradient-to-r from-[#3D127A] via-[#6B21A8] to-[#9A3412]/70 shadow-[0_14px_34px_-16px_rgba(168,85,247,0.65)]">
        {!heroImgFailed && (
          <img
            src={APP_ASSETS.giftcardBanner}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#2E0E60]/90 via-[#4C1D95]/70 to-[#1F0B3F]/85 pointer-events-none"
        />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-gradient-to-br from-[#F43F5E] via-[#C026D3] to-[#F5B727] flex items-center justify-center text-white shadow-lg shrink-0">
              <Gift className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-bold text-white leading-tight">
                Complete Tasks
              </h2>
              <p className="text-sm sm:text-base font-bold text-[#FFE066] leading-tight mt-0.5">
                Get Free Coins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="min-h-[42px] px-4 sm:px-5 rounded-full gold-gradient-bg text-[#1A0D02] font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-[0_6px_20px_-6px_rgba(245,183,39,0.85)] hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Start Now</span>
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>
      </div>

      {/* Popular Tasks */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#F5B727]" />
            <h2 className="text-base sm:text-lg font-bold text-[#F8F6FC]">Popular Tasks</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="text-xs font-semibold text-[#C4A8FF] hover:text-[#FFE066] inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>See All</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {/* WB Task Shortcut */}
          <button
            type="button"
            onClick={() => onOpenTaskCategory('wb')}
            className="w-full min-h-[68px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#23124A]/95 to-[#160B33]/95 border border-purple-400/30 hover:border-[#F5B727]/55 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#7C2AE8] to-[#A855F7] flex items-center justify-center text-white shrink-0 shadow-[0_0_16px_rgba(168,85,247,0.45)]">
                <Megaphone className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-white truncate">WB Task</div>
                <div className="text-xs text-[#C3B8DE] flex items-center gap-1.5 mt-0.5">
                  <span>Submit & Earn</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                      wbStatus.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {wbStatus.countdownLabel}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1.5 rounded-full bg-[#3A280A] border border-[#F5B727]/50 font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FFE066] inline-flex items-center gap-1">
                <Coins className="h-3.5 w-3.5" />
                +{formatCoins(taskSettings.wbTaskConfig.rewardCoins)}
              </span>
              <ChevronRight className="h-4 w-4 text-[#C4A8FF]" />
            </div>
          </button>

          {/* TG Task Shortcut */}
          <button
            type="button"
            onClick={() => onOpenTaskCategory('tg')}
            className="w-full min-h-[68px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#1D164B]/95 to-[#130C33]/95 border border-purple-400/30 hover:border-[#F5B727]/55 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#38BDF8] flex items-center justify-center text-white shrink-0 shadow-[0_0_16px_rgba(56,189,248,0.4)]">
                <Send className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-white truncate">TG Task</div>
                <div className="text-xs text-[#C3B8DE] flex items-center gap-1.5 mt-0.5">
                  <span>Submit & Earn</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                      tgStatus.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {tgStatus.countdownLabel}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1.5 rounded-full bg-[#3A280A] border border-[#F5B727]/50 font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FFE066] inline-flex items-center gap-1">
                <Coins className="h-3.5 w-3.5" />
                +{formatCoins(taskSettings.tgTaskConfig.rewardCoins)}
              </span>
              <ChevronRight className="h-4 w-4 text-[#C4A8FF]" />
            </div>
          </button>

          {/* Additional App Tasks */}
          {otherTasks.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => onOpenTaskCategory('app')}
              className="w-full min-h-[62px] px-4 py-3 rounded-2xl bg-[#160D2E]/90 border border-purple-400/20 hover:border-[#F5B727]/40 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F8F6FC] truncate">{task.title}</div>
                <div className="text-xs text-[#8E82AA] uppercase mt-0.5">
                  {task.appSection === 'review_earn'
                    ? 'Review & Earn'
                    : task.appSection === 'follow_join'
                      ? 'Follow & Join'
                      : task.appSection === 'app_download'
                        ? 'App Download'
                        : `${task.category} task`}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono tabular-nums text-sm font-bold text-[#FFE066]">
                  {task.rewardLabel || `+${formatCoins(task.rewardCoins)}`}
                </span>
                <ChevronRight className="h-4 w-4 text-[#8E82AA]" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Daily Bonus Quick Claim Dialog */}
      <Dialog
        open={dailyModalOpen}
        onClose={() => setDailyModalOpen(false)}
        title="Daily Bonus Check-In"
        subtitle={`Current streak: ${user.checkInStreak} day${user.checkInStreak === 1 ? '' : 's'}`}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-7 gap-1.5">
            {dailyRewards.map((reward, idx) => {
              const streakPos = user.checkInStreak % dailyRewards.length;
              const isClaimed = checkedInToday
                ? idx <= (user.checkInStreak - 1) % dailyRewards.length
                : idx < streakPos;
              const isToday = idx === nextIdx && !checkedInToday;
              return (
                <div
                  key={idx}
                  className={`py-2.5 px-1 rounded-xl border text-center ${
                    isClaimed
                      ? 'bg-[#2D1560] border-[#F5B727]/50 text-[#FFE066]'
                      : isToday
                        ? 'bg-[#3B1980] border-[#C084FC] text-white'
                        : 'bg-[#0D071B] border-white/10 text-[#8E82AA]'
                  }`}
                >
                  <div className="text-[10px] font-medium">D{idx + 1}</div>
                  <div className="mt-1 font-mono tabular-nums text-[10px]">
                    {isClaimed ? '✓' : `+${formatCoins(reward)}`}
                  </div>
                </div>
              );
            })}
          </div>
          <Button
            variant={checkedInToday ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            isLoading={dailyLoading}
            disabled={checkedInToday || !taskSettings.dailyBonus.enabled}
            onClick={handleCheckIn}
            leftIcon={checkedInToday ? <Check className="h-4 w-4 text-[#34D399]" /> : undefined}
          >
            {!taskSettings.dailyBonus.enabled
              ? 'Daily Bonus Paused'
              : checkedInToday
                ? 'Claimed Today'
                : `Claim +${formatCoins(todayReward)} Coins`}
          </Button>
        </div>
      </Dialog>

      {/* Support Dialog */}
      <Dialog
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title="Help & Support"
        subtitle="Need help with a task, approval, or withdrawal?"
      >
        <div className="space-y-3">
          {taskSettings.telegramChannelLink && (
            <a
              href={taskSettings.telegramChannelLink}
              target="_blank"
              rel="noreferrer"
              className="w-full min-h-[54px] px-4 rounded-xl bg-[#1C2A4D] border border-sky-400/35 flex items-center justify-between text-sm font-semibold text-white hover:brightness-110 transition-all"
            >
              <span className="flex items-center gap-3">
                <Send className="h-5 w-5 text-[#38BDF8]" />
                <span>Official Telegram Channel</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#7DD3FC]" />
            </a>
          )}
          <div className="p-4 rounded-xl bg-[#120B24] hairline-border space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8F6FC]">
              <Mail className="h-4 w-4 text-[#FFE066]" />
              <span>Support Timing</span>
            </div>
            <p className="text-xs text-[#C3B8DE] leading-relaxed">
              WB & TG tasks open daily during 5:00 PM – 7:00 PM IST and all day on Sunday. Payout requests are reviewed and processed directly inside the app.
            </p>
          </div>
          <Button variant="secondary" fullWidth onClick={() => setSupportOpen(false)}>
            Close
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
