import React from 'react';
import {
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  ClipboardList,
  Copy,
  MessageSquare,
  Send,
  Smartphone,
  Users,
} from 'lucide-react';
import type { RewardTask, TaskCategory } from '../../types/models';
import { formatCoins } from '../../services/currency';

const CATEGORY_ICON: Record<TaskCategory, React.ReactNode> = {
  wb: <MessageSquare className="h-[18px] w-[18px]" />,
  tg: <Send className="h-[18px] w-[18px]" />,
  copy: <Copy className="h-[18px] w-[18px]" />,
  app: <Smartphone className="h-[18px] w-[18px]" />,
  quick: <BookOpen className="h-[18px] w-[18px]" />,
  survey: <ClipboardList className="h-[18px] w-[18px]" />,
  offer: <Smartphone className="h-[18px] w-[18px]" />,
  referral: <Users className="h-[18px] w-[18px]" />,
  checkin: <CalendarCheck className="h-[18px] w-[18px]" />,
};

const CATEGORY_LABEL: Record<TaskCategory, string> = {
  wb: 'WB Task',
  tg: 'TG Task',
  copy: 'Copy Task',
  app: 'App Task',
  quick: 'Quick Task',
  survey: 'Survey',
  offer: 'App Offer',
  referral: 'Referral',
  checkin: 'Daily Check-In',
};

interface TaskListRowProps {
  task: RewardTask;
  completed?: boolean;
  onSelect: (task: RewardTask) => void;
}

export const TaskListRow: React.FC<TaskListRowProps> = ({
  task,
  completed = false,
  onSelect,
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(task)}
      className="w-full min-h-[68px] flex items-center justify-between gap-4 px-4 py-3.5 text-left rounded-2xl transition-colors duration-150 bg-[#110E19]/80 hover:bg-[#191426] hairline-border cursor-pointer group"
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div
          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            completed
              ? 'bg-[#133229] text-[#34D399]'
              : 'bg-[#23163A] text-[#B79CED] group-hover:text-[#F0D27D]'
          }`}
        >
          {completed ? <Check className="h-[18px] w-[18px]" /> : CATEGORY_ICON[task.category]}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-[#F6F4FA] truncate">{task.title}</div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#867D9B] truncate">
            <span>{CATEGORY_LABEL[task.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{task.estimatedMinutes} min</span>
            {completed && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#34D399]">Completed</span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="text-right">
          <div
            className={`font-mono tabular-nums text-sm font-semibold leading-none ${
              completed ? 'text-[#867D9B]' : 'text-[#F0D27D]'
            }`}
          >
            +{formatCoins(task.rewardCoins)}
          </div>
          <div className="text-[11px] text-[#867D9B] mt-1 leading-none">coins</div>
        </div>
        <ChevronRight
          className="h-4 w-4 text-[#867D9B] group-hover:text-[#F6F4FA] transition-colors"
          aria-hidden="true"
        />
      </div>
    </button>
  );
};
