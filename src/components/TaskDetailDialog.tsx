import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Coins, ShieldCheck } from 'lucide-react';
import { formatCoins } from '../services/currency';
import type { RewardTask } from '../types/models';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { SuccessNotice } from './ui/StateViews';

interface TaskDetailDialogProps {
  task: RewardTask | null;
  isCompleted: boolean;
  onClose: () => void;
  onClaimTask: (task: RewardTask) => void;
}

export const TaskDetailDialog: React.FC<TaskDetailDialogProps> = ({
  task,
  isCompleted,
  onClose,
  onClaimTask,
}) => {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [isClaiming, setIsClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState(false);

  useEffect(() => {
    setCheckedSteps([]);
    setIsClaiming(false);
    setJustClaimed(false);
  }, [task?.id]);

  if (!task) return null;

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );
  };

  const allChecked = checkedSteps.length === task.steps.length;

  const handleClaim = () => {
    setIsClaiming(true);
    window.setTimeout(() => {
      onClaimTask(task);
      setIsClaiming(false);
      setJustClaimed(true);
    }, 550);
  };

  return (
    <Dialog
      open={Boolean(task)}
      onClose={onClose}
      title={task.title}
      subtitle={`${task.category.charAt(0).toUpperCase() + task.category.slice(1)} · Estimated ${task.estimatedMinutes} min`}
      footer={
        justClaimed ? (
          <Button variant="primary" size="lg" fullWidth onClick={onClose}>
            Return to App
          </Button>
        ) : (
          <Button
            variant={isCompleted ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            isLoading={isClaiming}
            disabled={isCompleted || !allChecked}
            onClick={handleClaim}
            leftIcon={isCompleted ? <CheckCircle2 className="h-4 w-4 text-[#34D399]" /> : undefined}
          >
            {isCompleted
              ? 'Already Completed'
              : allChecked
                ? `Verify & Claim +${formatCoins(task.rewardCoins)} Coins`
                : `Complete Steps (${checkedSteps.length}/${task.steps.length})`}
          </Button>
        )
      }
    >
      {justClaimed ? (
        <SuccessNotice
          title={`+${formatCoins(task.rewardCoins)} coins credited`}
          description={`"${task.title}" has been recorded in your fractional wallet ledger.`}
        />
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#1A1328] hairline-gold p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#2B1D47] flex items-center justify-center text-[#F0D27D] shrink-0">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs text-[#B4ABCA]">Reward Payout</div>
                <div className="font-mono tabular-nums text-xl font-semibold text-[#F0D27D]">
                  +{formatCoins(task.rewardCoins)} coins
                </div>
              </div>
            </div>
            <div className="text-right text-xs text-[#867D9B] space-y-1">
              <div className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                <span>{task.estimatedMinutes} min</span>
              </div>
              <div>Daily cap: {task.dailyCap}</div>
            </div>
          </div>

          <p className="text-sm text-[#B4ABCA] leading-relaxed">{task.description}</p>

          <div>
            <h3 className="text-xs font-semibold text-[#F6F4FA] mb-2.5">
              Completion Checklist
            </h3>
            <div className="space-y-2">
              {task.steps.map((step, idx) => {
                const checked = isCompleted || checkedSteps.includes(idx);
                return (
                  <button
                    key={step}
                    type="button"
                    disabled={isCompleted}
                    onClick={() => toggleStep(idx)}
                    className={`w-full min-h-[48px] px-3.5 py-3 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer disabled:cursor-default ${
                      checked
                        ? 'bg-[#132623] border-[#34D399]/35 text-[#F6F4FA]'
                        : 'bg-[#0D0A14] border-white/[0.08] text-[#B4ABCA] hover:border-white/20'
                    }`}
                  >
                    <div
                      className={`mt-0.5 h-4 w-4 rounded-md border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[#34D399] border-[#34D399] text-[#08070B]'
                          : 'border-[#867D9B]'
                      }`}
                    >
                      {checked && <span className="text-[11px] font-bold leading-none">✓</span>}
                    </div>
                    <span className="text-xs sm:text-sm leading-snug">{step}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#867D9B]">
            <ShieldCheck className="h-4 w-4 text-[#B79CED] shrink-0 mt-0.5" />
            <span>
              In Stage 2 (Firebase), task completion will verify server-side rules before crediting your wallet.
            </span>
          </div>
        </div>
      )}
    </Dialog>
  );
};
