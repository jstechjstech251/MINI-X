import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Coins,
  Crown,
  Filter,
  Flame,
  Gift,
  Play,
  Rocket,
  Smartphone,
  Trophy,
  Zap,
} from 'lucide-react';
import { formatCoins } from '../../services/currency';
import { toSafeMediaUrl } from '../../services/externalLinks';
import type { AppTaskSection, RewardTask, TaskSubmission } from '../../types/models';

interface AppTaskHubViewProps {
  tasks: RewardTask[];
  submissionByTaskId: Map<string, TaskSubmission>;
  carouselSeconds: number;
  unreadNotifications: number;
  onBack: () => void;
  onOpenNotifications: () => void;
  onSelectTask: (taskId: string) => void;
}

const FILTER_OPTIONS: Array<{ id: 'all' | AppTaskSection; label: string }> = [
  { id: 'all', label: 'All App Tasks' },
  { id: 'app_download', label: 'App Download' },
  { id: 'review_earn', label: 'Review & Earn' },
  { id: 'follow_join', label: 'Follow & Join' },
];

function getTaskSubtitle(task: RewardTask): string {
  if (task.appSection === 'review_earn') return 'Review & Earn Reward';
  if (task.appSection === 'follow_join') return 'Follow or Join Channel';
  if (task.appSubType && task.appSubType !== 'App Download') return task.appSubType;
  return 'Download & Install App';
}

function getTaskThumbnail(task: RewardTask): string {
  return toSafeMediaUrl(
    task.taskImageUrl || (task.demoMediaType === 'image' ? task.demoMediaUrl : ''),
  );
}

const ICON_GRADIENTS = [
  'from-[#7C2AE8] to-[#A855F7]',
  'from-[#2563EB] to-[#38BDF8]',
  'from-[#059669] to-[#34D399]',
  'from-[#DB2777] to-[#F472B6]',
  'from-[#D97706] to-[#FBBF24]',
];

function getFallbackGradient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return ICON_GRADIENTS[hash % ICON_GRADIENTS.length];
}

export const AppTaskHubView: React.FC<AppTaskHubViewProps> = ({
  tasks,
  submissionByTaskId,
  carouselSeconds,
  unreadNotifications,
  onBack,
  onOpenNotifications,
  onSelectTask,
}) => {
  const [filter, setFilter] = useState<'all' | AppTaskSection>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const allTasksRef = useRef<HTMLElement | null>(null);

  const safeIntervalMs = Math.max(1, Math.min(30, Math.round(carouselSeconds || 2))) * 1000;

  // Top App Tasks: strictly pinned tasks first (sorted by topTaskOrder),
  // falling back to top active tasks if admin hasn't pinned any yet.
  const topTasks = useMemo(() => {
    const pinned = tasks
      .filter((t) => t.isTopTask)
      .sort((a, b) => {
        const orderDiff = (a.topTaskOrder ?? 999) - (b.topTaskOrder ?? 999);
        if (orderDiff !== 0) return orderDiff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    if (pinned.length > 0) return pinned;
    return tasks.slice(0, 6);
  }, [tasks]);

  const safeIndex = topTasks.length > 0 ? activeIndex % topTasks.length : 0;

  useEffect(() => {
    if (topTasks.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % topTasks.length);
    }, safeIntervalMs);
    return () => window.clearInterval(timer);
  }, [topTasks.length, safeIntervalMs, isPaused]);

  const filteredTasks = useMemo(() => {
    if (filter === 'all') return tasks;
    return tasks.filter((t) => (t.appSection || 'app_download') === filter);
  }, [tasks, filter]);

  const handlePrev = () => {
    if (topTasks.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + topTasks.length) % topTasks.length);
  };

  const handleNext = () => {
    if (topTasks.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % topTasks.length);
  };

  const scrollToAllTasks = () => {
    setFilter('all');
    setFilterOpen(false);
    allTasksRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleClaimNow = () => {
    const nextUnfinished =
      tasks.find((t) => {
        const sub = submissionByTaskId.get(t.id);
        return !sub || sub.status === 'rejected';
      }) ?? tasks[0] ?? null;
    if (nextUnfinished) {
      onSelectTask(nextUnfinished.id);
    } else {
      scrollToAllTasks();
    }
  };

  // Build visible 3-slot carousel window (left, center, right)
  const centerTask = topTasks[safeIndex];
  const leftTask =
    topTasks.length > 1 ? topTasks[(safeIndex - 1 + topTasks.length) % topTasks.length] : null;
  const rightTask =
    topTasks.length > 2 ? topTasks[(safeIndex + 1) % topTasks.length] : null;

  const currentFilterLabel =
    FILTER_OPTIONS.find((o) => o.id === filter)?.label ?? 'Filter';

  return (
    <div className="space-y-4 sm:space-y-5 pb-6 animate-fade-up">
      {/* Top Full-Screen Brand Header */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to tasks"
          className="h-11 w-11 rounded-full bg-[#1C0D3B] border border-purple-300/35 hover:border-[#F5B727]/65 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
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
          onClick={onOpenNotifications}
          aria-label="Open notifications"
          className="relative h-11 w-11 rounded-full bg-[#1C0D3B] border border-purple-300/35 hover:border-[#F5B727]/65 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
        >
          <Bell className="h-5 w-5" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] border border-[#0B041A] text-[10px] font-bold text-white flex items-center justify-center font-mono">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </button>
      </div>

      {/* Glowing Hero Banner: App Task — Download & Earn Coins */}
      <div className="relative overflow-hidden rounded-3xl px-4 py-4 sm:px-6 sm:py-5 bg-gradient-to-r from-[#2E0F6B] via-[#4C1D95] to-[#230B52] border border-[#F5B727]/55">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-[#38BDF8] via-[#2563EB] to-[#6D28D9] border border-white/30 flex items-center justify-center text-white shrink-0">
              <Smartphone className="h-7 w-7 sm:h-8 sm:w-8" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold italic text-white leading-tight tracking-tight truncate">
                App Task
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#F5DC93] truncate">
                Download &amp; Earn Coins
              </p>
            </div>
          </div>

          <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-[#FFE066] via-[#F5B727] to-[#D97706] border border-[#FFF7D6]/60 flex items-center justify-center text-[#3B1702] shrink-0">
            <Gift className="h-7 w-7 sm:h-8 sm:w-8" />
            <span className="absolute -bottom-1.5 -left-2 h-6 w-6 rounded-full bg-[#FFE066] border-2 border-[#B45309] flex items-center justify-center text-[#5C2A03]">
              <Coins className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 1: TOP APP TASKS (Auto-Rotating Showcase Carousel) */}
      {topTasks.length > 0 && (
        <section
          className="space-y-3"
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Flame className="h-5 w-5 text-[#FB923C] fill-[#F59E0B] shrink-0" />
              <h2 className="text-lg sm:text-xl font-extrabold text-white truncate">
                Top App Tasks
              </h2>
            </div>
            <button
              type="button"
              onClick={scrollToAllTasks}
              className="min-h-[34px] px-3.5 rounded-full bg-gradient-to-r from-[#5B21B6] to-[#7C2AE8] border border-purple-300/40 text-xs font-bold text-white inline-flex items-center gap-1 hover:brightness-110 cursor-pointer shrink-0 transition-all"
            >
              <span>See All</span>
              <ChevronsRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative flex items-center gap-2">
            {topTasks.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous top task"
                className="h-9 w-7 sm:h-10 sm:w-8 rounded-lg bg-gradient-to-b from-[#FFE066] to-[#F5B727] text-[#1A0D02] flex items-center justify-center shrink-0 cursor-pointer hover:brightness-105 transition-all"
              >
                <ChevronLeft className="h-5 w-5 stroke-[2.6]" />
              </button>
            )}

            <div className="flex-1 min-w-0 grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
              {topTasks.length === 1 ? (
                <div className="col-span-3 max-w-xs mx-auto w-full">
                  <TopCarouselCard
                    task={centerTask}
                    isCenter
                    onSelect={() => onSelectTask(centerTask.id)}
                  />
                </div>
              ) : (
                <>
                  {/* Left preview card */}
                  <div className="opacity-90 flex">
                    {leftTask ? (
                      <TopCarouselCard
                        task={leftTask}
                        isCenter={false}
                        onSelect={() => onSelectTask(leftTask.id)}
                      />
                    ) : (
                      <div className="w-full" />
                    )}
                  </div>

                  {/* Center highlighted gold-border card */}
                  <div className="flex scale-[1.03] z-10">
                    <TopCarouselCard
                      task={centerTask}
                      isCenter
                      onSelect={() => onSelectTask(centerTask.id)}
                    />
                  </div>

                  {/* Right preview card */}
                  <div className="opacity-90 flex">
                    {rightTask ? (
                      <TopCarouselCard
                        task={rightTask}
                        isCenter={false}
                        onSelect={() => onSelectTask(rightTask.id)}
                      />
                    ) : leftTask ? (
                      <TopCarouselCard
                        task={leftTask}
                        isCenter={false}
                        onSelect={() => onSelectTask(leftTask.id)}
                      />
                    ) : (
                      <div className="w-full" />
                    )}
                  </div>
                </>
              )}
            </div>

            {topTasks.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next top task"
                className="h-9 w-7 sm:h-10 sm:w-8 rounded-lg bg-gradient-to-b from-[#FFE066] to-[#F5B727] text-[#1A0D02] flex items-center justify-center shrink-0 cursor-pointer hover:brightness-105 transition-all"
              >
                <ChevronRight className="h-5 w-5 stroke-[2.6]" />
              </button>
            )}
          </div>

          {/* Carousel Pagination Dots */}
          {topTasks.length > 1 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              {topTasks.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show top task ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'w-5 bg-[#F5B727]'
                      : 'w-2.5 bg-[#7C2AE8]/70 hover:bg-[#A855F7]'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: ALL APP TASKS */}
      <section ref={allTasksRef} className="space-y-3 scroll-mt-4">
        <div className="flex items-center justify-between gap-2 relative">
          <div className="flex items-center gap-2 min-w-0">
            <Rocket className="h-5 w-5 text-[#FBBF24] shrink-0" />
            <h2 className="text-lg sm:text-xl font-extrabold text-white truncate">
              All App Tasks
            </h2>
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className="min-h-[36px] px-3.5 rounded-full bg-[#1C0E3D] border border-purple-300/40 hover:border-[#F5B727]/65 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Filter className="h-3.5 w-3.5 text-[#E9D5FF]" />
              <span>{filter === 'all' ? 'Filter' : currentFilterLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#C4A8FF]" />
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#160B30] border border-purple-300/35 p-1.5 z-30 space-y-1">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setFilter(opt.id);
                      setFilterOpen(false);
                    }}
                    className={`w-full min-h-[36px] px-3 rounded-xl text-left text-xs font-semibold cursor-pointer transition-colors ${
                      filter === opt.id
                        ? 'bg-[#351A6E] text-[#FFE066]'
                        : 'text-[#E9D5FF] hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl p-6 bg-[#130829] border border-purple-400/25 text-center space-y-1.5">
            <Smartphone className="h-7 w-7 text-[#C4A8FF] mx-auto" />
            <div className="text-sm font-bold text-white">No App Tasks Yet</div>
            <div className="text-xs text-[#C3B8DE]">
              Naye app tasks yahan live dikhenge.
            </div>
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden bg-[#120729] border border-purple-400/35 divide-y divide-purple-400/25">
            {filteredTasks.map((task) => {
              const thumb = getTaskThumbnail(task);
              const sub = submissionByTaskId.get(task.id);
              const difficulty = task.difficulty ?? 'Easy';
              const isMedium = difficulty === 'Medium';
              const isHard = difficulty === 'Hard';
              return (
                <div
                  key={task.id}
                  onClick={() => onSelectTask(task.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTask(task.id);
                    }
                  }}
                  className="w-full px-3 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5 hover:bg-[#1D0C40] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={task.title}
                        loading="lazy"
                        className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl object-cover border border-purple-300/30 shrink-0 bg-white/5"
                      />
                    ) : (
                      <div
                        className={`h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br ${getFallbackGradient(task.id)} border border-white/25 flex items-center justify-center text-white shrink-0`}
                      >
                        <Smartphone className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="text-sm sm:text-base font-bold text-white truncate leading-tight">
                        {task.title}
                      </div>
                      <div className="text-[11px] sm:text-xs text-[#C3B8DE] truncate mt-0.5">
                        {getTaskSubtitle(task)}
                        {sub && (
                          <span
                            className={`ml-1.5 font-semibold capitalize ${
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
                      <div className="mt-1 flex items-center gap-2 sm:hidden">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isHard
                              ? 'bg-[#4C1726] text-[#FDA4AF]'
                              : isMedium
                                ? 'bg-[#4D290A] text-[#FCD34D]'
                                : 'bg-[#361B70] text-[#E9D5FF]'
                          }`}
                        >
                          {isMedium || isHard ? (
                            <BarChart2 className="h-2.5 w-2.5" />
                          ) : (
                            <Zap className="h-2.5 w-2.5 fill-current" />
                          )}
                          <span>{difficulty}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold text-[#FFE066]">
                          <Coins className="h-3 w-3 text-[#F5B727]" />
                          <span>{task.rewardLabel || `+${formatCoins(task.rewardCoins)}`}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Desktop/Tablet inline difficulty + coin badge */}
                  <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        isHard
                          ? 'bg-[#4C1726] text-[#FDA4AF]'
                          : isMedium
                            ? 'bg-[#4D290A] text-[#FCD34D]'
                            : 'bg-[#361B70] text-[#E9D5FF]'
                      }`}
                    >
                      {isMedium || isHard ? (
                        <BarChart2 className="h-3 w-3" />
                      ) : (
                        <Zap className="h-3 w-3 fill-current" />
                      )}
                      <span>{difficulty}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-sm font-extrabold text-[#FFE066] min-w-[64px] justify-end">
                      <Coins className="h-4 w-4 text-[#F5B727]" />
                      <span>{task.rewardLabel || `+${formatCoins(task.rewardCoins)}`}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTask(task.id);
                    }}
                    className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#9333EA] border border-[#F5B727]/80 text-[11px] sm:text-xs font-extrabold text-white inline-flex items-center gap-1 hover:brightness-110 cursor-pointer shrink-0 whitespace-nowrap transition-all"
                  >
                    <span>Start Task</span>
                    <Play className="h-3 w-3 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Bonus Strip */}
      <div className="rounded-2xl px-4 py-3.5 bg-gradient-to-r from-[#2D1066] via-[#3E1380] to-[#240B52] border border-[#F5B727]/50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#FFE066] to-[#D97706] flex items-center justify-center text-[#3B1702] shrink-0">
            <Trophy className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-white truncate">
              Complete App Tasks
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-[#FFE066] truncate">
              Get Extra Bonus Coins!
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClaimNow}
          className="min-h-[40px] px-4 rounded-full gold-gradient-bg text-[#1A0D02] text-xs font-extrabold inline-flex items-center gap-1 hover:brightness-105 cursor-pointer shrink-0 whitespace-nowrap transition-all"
        >
          <span>Claim Now</span>
          <Play className="h-3 w-3 fill-current" />
        </button>
      </div>
    </div>
  );
};

interface TopCarouselCardProps {
  task: RewardTask;
  isCenter: boolean;
  onSelect: () => void;
}

const TopCarouselCard: React.FC<TopCarouselCardProps> = ({ task, isCenter, onSelect }) => {
  const thumb = getTaskThumbnail(task);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-between gap-2 text-center cursor-pointer transition-all ${
        isCenter
          ? 'bg-gradient-to-b from-[#331960] via-[#220F42] to-[#130829] border-2 border-[#F5B727]'
          : 'bg-gradient-to-b from-[#231047] to-[#130829] border border-purple-300/40 hover:border-[#F5B727]/60'
      }`}
    >
      <div className="flex flex-col items-center gap-1.5 w-full min-w-0">
        {thumb ? (
          <img
            src={thumb}
            alt={task.title}
            loading="lazy"
            className={`rounded-xl object-cover border border-white/25 bg-white/5 ${
              isCenter ? 'h-12 w-12 sm:h-14 sm:w-14' : 'h-10 w-10 sm:h-12 sm:w-12'
            }`}
          />
        ) : (
          <div
            className={`rounded-xl bg-gradient-to-br ${getFallbackGradient(task.id)} border border-white/25 flex items-center justify-center text-white ${
              isCenter ? 'h-12 w-12 sm:h-14 sm:w-14' : 'h-10 w-10 sm:h-12 sm:w-12'
            }`}
          >
            <Smartphone className={isCenter ? 'h-6 w-6' : 'h-5 w-5'} />
          </div>
        )}
        <div
          className={`w-full font-extrabold text-white truncate leading-tight ${
            isCenter ? 'text-xs sm:text-sm' : 'text-[11px] sm:text-xs'
          }`}
        >
          {task.title}
        </div>
        <div
          className={`font-mono tabular-nums font-bold text-[#FFE066] truncate max-w-full ${
            isCenter ? 'text-[11px] sm:text-xs' : 'text-[10px] sm:text-[11px]'
          }`}
        >
          {task.rewardLabel || `+${formatCoins(task.rewardCoins)} Coins`}
        </div>
      </div>

      <span
        className={`w-full min-h-[28px] sm:min-h-[32px] px-2 rounded-full text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap ${
          isCenter
            ? 'gold-gradient-bg text-[#1A0D02]'
            : 'bg-gradient-to-r from-[#6D28D9] to-[#9333EA] text-white'
        }`}
      >
        <span>{isCenter ? 'Start Now' : 'Start'}</span>
        <Play className="h-2.5 w-2.5 fill-current" />
      </span>
    </button>
  );
};
