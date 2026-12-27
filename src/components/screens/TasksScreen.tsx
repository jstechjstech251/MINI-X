import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  ChevronRight,
  Clock,
  Coins,
  Megaphone,
  Send,
  Smartphone,
  Ticket,
  Video,
  Volume2,
} from 'lucide-react';
import { formatCoins } from '../../services/currency';
import { evaluateScheduleWindow, getTodayIstKey } from '../../services/schedule';
import type {
  AppTaskSection,
  LiveSession,
  MiniXState,
  RewardTask,
  TaskSubmission,
} from '../../types/models';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/StateViews';
import { LiveFiveStepFlow } from '../tasks/LiveFiveStepFlow';
import { LiveTaskDetailView } from '../tasks/LiveTaskDetailView';
import { PromoCodeView } from '../tasks/PromoCodeView';

type HubSection = 'overview' | 'wb' | 'tg' | 'app' | 'promo';

interface TasksScreenProps {
  state: MiniXState;
  initialHub?: HubSection | null;
  onInitialHubConsumed?: () => void;
  onDailyCheckIn: () => Promise<void>;
  onSubmitTask: (
    task: RewardTask,
    payload: { mobileNumber?: string; proofText?: string },
  ) => Promise<void>;
  onClickOkay: (submissionId: string) => Promise<void>;
  onRedeemPromo: (code: string) => Promise<{ rewardCoins: number; code: string }>;
  onStartLiveSession: (category: 'wb' | 'tg', mobileNumber: string) => Promise<void>;
  onSubmitAfterCode: (sessionId: string) => Promise<void>;
  onSubmitFinal: (sessionId: string) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const TasksScreen: React.FC<TasksScreenProps> = ({
  state,
  initialHub,
  onInitialHubConsumed,
  onDailyCheckIn,
  onSubmitTask,
  onClickOkay,
  onRedeemPromo,
  onStartLiveSession,
  onSubmitAfterCode,
  onSubmitFinal,
  onNotify,
}) => {
  const [hub, setHub] = useState<HubSection>(initialHub ?? 'overview');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [appSectionFilter, setAppSectionFilter] = useState<'all' | AppTaskSection>('all');
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dismissedSessionIds, setDismissedSessionIds] = useState<string[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (initialHub) {
      setHub(initialHub);
      setActiveTaskId(null);
      onInitialHubConsumed?.();
    }
  }, [initialHub, onInitialHubConsumed]);

  useEffect(() => {
    if (hub !== 'overview' || activeTaskId) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [hub, activeTaskId]);

  const wbStatus = evaluateScheduleWindow(state.taskSettings.wbSchedule, now);
  const tgStatus = evaluateScheduleWindow(state.taskSettings.tgSchedule, now);
  const todayKey = getTodayIstKey(now);
  const checkedInToday = state.user.lastCheckInDate === todayKey;
  const dailyRewards = state.taskSettings.dailyBonus.rewards;
  const nextDayIndex = checkedInToday
    ? Math.max(0, (state.user.checkInStreak - 1) % dailyRewards.length)
    : state.user.checkInStreak % dailyRewards.length;
  const todayReward = dailyRewards[nextDayIndex] ?? 0.12;

  const getActiveLiveSession = (cat: 'wb' | 'tg'): LiveSession | null =>
    state.liveSessions.find(
      (s) => s.userId === state.user.uid && s.category === cat && s.status === 'active',
    ) ?? null;

  const getLastCompletedSession = (cat: 'wb' | 'tg'): LiveSession | null =>
    state.liveSessions.find(
      (s) =>
        s.userId === state.user.uid &&
        s.category === cat &&
        s.status !== 'active' &&
        !dismissedSessionIds.includes(s.id),
    ) ?? null;

  const submissionByTaskId = useMemo(() => {
    const map = new Map<string, TaskSubmission>();
    for (const sub of state.submissions) {
      if (sub.userId === state.user.uid) {
        map.set(sub.taskId, sub);
      }
    }
    return map;
  }, [state.submissions, state.user.uid]);

  const otherActiveTasks = useMemo(
    () => state.tasks.filter((t) => t.isActive && t.category === 'app'),
    [state.tasks],
  );

  const activeTask = activeTaskId
    ? state.tasks.find((t) => t.id === activeTaskId) ?? null
    : null;

  const handleDailyClick = async () => {
    if (checkedInToday || !state.taskSettings.dailyBonus.enabled) return;
    setDailyLoading(true);
    try {
      await onDailyCheckIn();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to claim daily bonus.', 'error');
    } finally {
      setDailyLoading(false);
    }
  };

  // 5-Step WB Live Flow
  if (hub === 'wb') {
    const active = getActiveLiveSession('wb');
    const lastDone = getLastCompletedSession('wb');
    return (
      <LiveFiveStepFlow
        category="wb"
        config={state.taskSettings.wbTaskConfig}
        schedule={state.taskSettings.wbSchedule}
        activeSession={active}
        lastCompletedSession={lastDone}
        onBack={() => setHub('overview')}
        onStartSubmitMobile={(mobile) => onStartLiveSession('wb', mobile)}
        onSubmitAfterCode={onSubmitAfterCode}
        onSubmitFinal={onSubmitFinal}
        onDismissResult={() => {
          if (lastDone) {
            setDismissedSessionIds((prev) => [...prev, lastDone.id]);
          }
        }}
        onNotify={onNotify}
      />
    );
  }

  // 5-Step TG Live Flow
  if (hub === 'tg') {
    const active = getActiveLiveSession('tg');
    const lastDone = getLastCompletedSession('tg');
    return (
      <LiveFiveStepFlow
        category="tg"
        config={state.taskSettings.tgTaskConfig}
        schedule={state.taskSettings.tgSchedule}
        activeSession={active}
        lastCompletedSession={lastDone}
        onBack={() => setHub('overview')}
        onStartSubmitMobile={(mobile) => onStartLiveSession('tg', mobile)}
        onSubmitAfterCode={onSubmitAfterCode}
        onSubmitFinal={onSubmitFinal}
        onDismissResult={() => {
          if (lastDone) {
            setDismissedSessionIds((prev) => [...prev, lastDone.id]);
          }
        }}
        onNotify={onNotify}
      />
    );
  }

  // Copy / App Task Detail Screen
  if (activeTask) {
    return (
      <LiveTaskDetailView
        task={activeTask}
        submission={submissionByTaskId.get(activeTask.id)}
        onBack={() => setActiveTaskId(null)}
        onSubmit={(payload) => onSubmitTask(activeTask, payload)}
        onClickOkay={onClickOkay}
        onNotify={onNotify}
      />
    );
  }

  // Promo Code Screen
  if (hub === 'promo') {
    return (
      <PromoCodeView
        telegramChannelLink={state.taskSettings.telegramChannelLink}
        myRedemptions={state.promoRedemptions.filter((r) => r.userId === state.user.uid)}
        onBack={() => setHub('overview')}
        onRedeem={onRedeemPromo}
      />
    );
  }

  const wbActive = getActiveLiveSession('wb');
  const tgActive = getActiveLiveSession('tg');

  const categoryCards: Array<{
    id: HubSection;
    title: string;
    subtitle: string;
    rewardText: string;
    icon: React.ReactNode;
    iconBg: string;
    cardGlow: string;
    statusText?: string;
    statusOpen?: boolean;
  }> = [
    {
      id: 'wb',
      title: 'WB Task',
      subtitle: wbActive ? 'Round in progress — continue live' : 'Live reply task · Fast approval',
      rewardText: `+${formatCoins(state.taskSettings.wbTaskConfig.rewardCoins)}`,
      icon: <Megaphone className="h-6 w-6" />,
      iconBg: 'bg-gradient-to-br from-[#7C2AE8] to-[#A855F7] shadow-[0_0_20px_rgba(168,85,247,0.45)]',
      cardGlow: 'hover:border-[#C084FC]/60',
      statusText: wbActive ? 'In Progress' : wbStatus.countdownLabel,
      statusOpen: wbActive ? true : wbStatus.isOpen,
    },
    {
      id: 'tg',
      title: 'TG Task',
      subtitle: tgActive ? 'Round in progress — continue live' : 'Live reply task · Fast approval',
      rewardText: `+${formatCoins(state.taskSettings.tgTaskConfig.rewardCoins)}`,
      icon: <Send className="h-6 w-6" />,
      iconBg: 'bg-gradient-to-br from-[#2563EB] to-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.4)]',
      cardGlow: 'hover:border-[#38BDF8]/60',
      statusText: tgActive ? 'In Progress' : tgStatus.countdownLabel,
      statusOpen: tgActive ? true : tgStatus.isOpen,
    },
    {
      id: 'app',
      title: 'App Task',
      subtitle: 'Downloads, sign-ups & offers',
      rewardText: `${otherActiveTasks.filter((t) => t.category === 'app').length} active`,
      icon: <Smartphone className="h-6 w-6" />,
      iconBg: 'bg-gradient-to-br from-[#059669] to-[#34D399] shadow-[0_0_18px_rgba(52,211,153,0.35)]',
      cardGlow: 'hover:border-[#34D399]/55',
    },
    {
      id: 'promo',
      title: 'Promo Code',
      subtitle: 'Claim Telegram reward codes',
      rewardText: 'Instant',
      icon: <Ticket className="h-6 w-6" />,
      iconBg: 'bg-gradient-to-br from-[#DB2777] to-[#F472B6] shadow-[0_0_18px_rgba(244,114,182,0.35)]',
      cardGlow: 'hover:border-[#F472B6]/55',
    },
  ];

  const filteredTasks =
    hub === 'app'
      ? otherActiveTasks.filter(
          (t) => appSectionFilter === 'all' || (t.appSection || 'app_download') === appSectionFilter,
        )
      : otherActiveTasks;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Tasks Center</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#C3B8DE]">
            Earn fractional coins daily with WB, TG, App & Promo rewards.
          </p>
        </div>
        {hub !== 'overview' && (
          <Button variant="secondary" size="sm" onClick={() => setHub('overview')}>
            All Tasks
          </Button>
        )}
      </div>

      {/* Daily Bonus Card */}
      {hub === 'overview' && (
        <div className="relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#3D167A]/95 via-[#220F4E]/95 to-[#120826]/95 border border-[#F5B727]/40 shadow-[0_14px_34px_-16px_rgba(124,42,232,0.65)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-12 w-12 rounded-2xl gold-gradient-bg flex items-center justify-center text-[#1A0D02] shadow-[0_0_20px_rgba(245,183,39,0.45)] shrink-0">
                <CalendarCheck className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white">Daily Bonus</h2>
                <p className="text-xs text-[#C3B8DE] mt-0.5">
                  Streak:{' '}
                  <span className="font-mono tabular-nums font-bold text-[#FFE066]">
                    {state.user.checkInStreak}d
                  </span>{' '}
                  · Today: +{formatCoins(todayReward)} coins
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={dailyLoading || checkedInToday || !state.taskSettings.dailyBonus.enabled}
              onClick={handleDailyClick}
              className={`min-h-[44px] px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                checkedInToday
                  ? 'bg-[#102A22] border border-[#34D399]/40 text-[#34D399]'
                  : 'gold-gradient-bg text-[#1A0D02] shadow-[0_8px_20px_-6px_rgba(245,183,39,0.7)] hover:brightness-105'
              } disabled:opacity-65`}
            >
              {checkedInToday && <Check className="h-4 w-4" />}
              <span>
                {!state.taskSettings.dailyBonus.enabled
                  ? 'Paused'
                  : dailyLoading
                    ? 'Claiming…'
                    : checkedInToday
                      ? 'Claimed Today'
                      : `Check In +${formatCoins(todayReward)}`}
              </span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {dailyRewards.map((reward, idx) => {
              const streakPos = state.user.checkInStreak % dailyRewards.length;
              const isClaimed = checkedInToday
                ? idx <= (state.user.checkInStreak - 1) % dailyRewards.length
                : idx < streakPos;
              const isToday = idx === nextDayIndex && !checkedInToday;
              return (
                <div
                  key={idx}
                  className={`py-2 px-0.5 rounded-xl border text-center transition-colors ${
                    isClaimed
                      ? 'bg-[#351A6E] border-[#F5B727]/55 text-[#FFE066]'
                      : isToday
                        ? 'bg-[#4C1D95]/80 border-[#C084FC] text-white'
                        : 'bg-[#0E0720]/90 border-white/10 text-[#8E82AA]'
                  }`}
                >
                  <div className="text-[10px] font-semibold">D{idx + 1}</div>
                  <div className="mt-0.5 font-mono tabular-nums text-[10px]">
                    {isClaimed ? '✓' : `+${formatCoins(reward)}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary WB & TG Live Cards + Category Grid */}
      {hub === 'overview' && (
        <div className="space-y-3">
          {/* Featured Full-Width WB & TG Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categoryCards.slice(0, 2).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setHub(cat.id)}
                className={`rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-[#261354]/95 to-[#150B30]/95 border border-purple-400/35 ${cat.cardGlow} flex items-center justify-between gap-3 text-left transition-all cursor-pointer shadow-[0_12px_28px_-16px_rgba(124,42,232,0.55)]`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`h-13 w-13 rounded-2xl flex items-center justify-center text-white shrink-0 ${cat.iconBg}`}
                  >
                    {cat.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-base sm:text-lg font-bold text-white truncate">
                      {cat.title}
                    </div>
                    <div className="text-xs text-[#C3B8DE] truncate mt-0.5">{cat.subtitle}</div>
                    {cat.statusText && (
                      <div
                        className={`mt-1.5 inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-semibold ${
                          cat.statusOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        <span>{cat.statusText}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="px-3 py-1 rounded-full bg-[#3A280A] border border-[#F5B727]/55 font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FFE066] inline-flex items-center gap-1">
                    <Coins className="h-3.5 w-3.5" />
                    {cat.rewardText}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#C4A8FF]" />
                </div>
              </button>
            ))}
          </div>

          {/* App / Promo Grid */}
          <div className="grid grid-cols-2 gap-3">
            {categoryCards.slice(2).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setHub(cat.id)}
                className={`rounded-2xl p-3 sm:p-4 purple-card-surface ${cat.cardGlow} flex flex-col items-center text-center gap-2 transition-all cursor-pointer`}
              >
                <div
                  className={`h-11 w-11 rounded-2xl flex items-center justify-center text-white shrink-0 ${cat.iconBg}`}
                >
                  {cat.icon}
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white leading-tight">
                    {cat.title}
                  </div>
                  <div className="mt-0.5 text-[10px] sm:text-xs font-mono tabular-nums text-[#FFE066]">
                    {cat.rewardText}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* App Task List */}
      {(hub === 'app' || (hub === 'overview' && filteredTasks.length > 0)) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-white">App Tasks</h2>
            <span className="text-xs text-[#C3B8DE] font-mono tabular-nums">
              {filteredTasks.length} item{filteredTasks.length === 1 ? '' : 's'}
            </span>
          </div>

          {hub === 'app' && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {(
                [
                  { id: 'all', label: 'All App Tasks' },
                  { id: 'app_download', label: 'App Download' },
                  { id: 'review_earn', label: 'Review & Earn' },
                  { id: 'follow_join', label: 'Follow & Join' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAppSectionFilter(tab.id)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                    appSectionFilter === tab.id
                      ? 'bg-[#351A6E] border-[#F5B727] text-[#FFE066]'
                      : 'bg-[#170C30] border-purple-400/20 text-[#C3B8DE]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {filteredTasks.length === 0 ? (
            <EmptyState
              title="No tasks published in this category yet"
              description="New App Tasks appear here live."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredTasks.map((task) => {
                const sub = submissionByTaskId.get(task.id);
                const thumb =
                  task.taskImageUrl || (task.demoMediaType === 'image' ? task.demoMediaUrl : '');
                const hasVideo = Boolean(
                  task.taskVideoUrl || (task.demoMediaType === 'video' && task.demoMediaUrl),
                );
                const hasVoice = Boolean(task.voiceGuideUrl);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setActiveTaskId(task.id)}
                    className="w-full min-h-[72px] px-3.5 py-3 rounded-2xl bg-gradient-to-r from-[#211147]/95 to-[#150B2E]/95 border border-purple-400/25 hover:border-[#F5B727]/50 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={task.title}
                          className="h-12 w-12 rounded-xl object-cover border border-purple-400/25 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm sm:text-base font-bold text-white truncate">
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#C3B8DE]">
                          <span className="uppercase">
                            {task.appSection === 'review_earn'
                              ? 'Review & Earn'
                              : task.appSection === 'follow_join'
                                ? 'Follow & Join'
                                : task.appSection === 'app_download'
                                  ? 'App Download'
                                  : task.category}
                          </span>
                          {hasVideo && (
                            <span className="inline-flex items-center gap-0.5 text-[#FDA4AF]">
                              <Video className="h-3 w-3" /> Video
                            </span>
                          )}
                          {hasVoice && (
                            <span className="inline-flex items-center gap-0.5 text-[#6EE7B7]">
                              <Volume2 className="h-3 w-3" /> Voice
                            </span>
                          )}
                          {sub && (
                            <span
                              className={`font-semibold capitalize ${
                                sub.status === 'approved'
                                  ? 'text-[#34D399]'
                                  : sub.status === 'rejected'
                                    ? 'text-[#FCA5A5]'
                                    : 'text-[#FBBF24]'
                              }`}
                            >
                              · {sub.status}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-3 py-1 rounded-full bg-[#3A280A] border border-[#F5B727]/50 font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FFE066]">
                        {task.rewardLabel || `+${formatCoins(task.rewardCoins)}`}
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#C4A8FF]" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
