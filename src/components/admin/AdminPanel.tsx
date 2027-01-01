import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  LayoutDashboard,
  Link2,
  Menu,
  MessageSquare,
  Plus,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  Users,
  WalletCards,
  X,
  XCircle,
} from 'lucide-react';
import {
  coinsToInr,
  formatCoins,
  formatDateTimeWithSeconds,
  formatInr,
  formatRelativeDate,
  formatTimeShort,
} from '../../services/currency';
import {
  DEFAULT_REFERRAL_SHARE_MESSAGE,
  buildReferralShareMessage,
} from '../../data/seedConfig';
import { normalizeStartUrl, toSafeMediaUrl } from '../../services/externalLinks';
import { formatElapsedSince } from '../../services/mediaService';
import {
  evaluateScheduleWindow,
  type ScheduleWindow,
} from '../../services/schedule';
import { uploadTaskMedia } from '../../services/firestoreService';
import type {
  AdminSectionId,
  AppTaskSubType,
  AutoNotifyConfig,
  LiveTaskConfig,
  MiniXState,
  PromoCode,
  RedeemFieldType,
  RedeemOption,
  RewardTask,
  SubmissionCategory,
  TaskSettingsDoc,
  TaskSubmission,
} from '../../types/models';
import { AdminAppTaskBuilder } from './AdminAppTaskBuilder';
import { AdminLiveDataSection, isUserOnlineNow } from './AdminLiveDataSection';
import { AdminNotificationsSection } from './AdminNotificationsSection';
import { LiveReplyAdminSection } from './LiveReplyAdminSection';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { EmptyState } from '../ui/StateViews';

const APP_SUBTYPES: AppTaskSubType[] = [
  'App Download',
  'App Installation',
  'Registration / Sign Up',
  'Profile Completion',
  'Game Tasks',
  'Other App Offers',
];

const NAV_ITEMS: Array<{
  id: AdminSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Live Data', icon: LayoutDashboard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'daily_bonus', label: 'Daily Bonus', icon: CalendarCheck },
  { id: 'wb_tasks', label: 'WB Tasks', icon: MessageSquare },
  { id: 'app_tasks', label: 'App Tasks', icon: Smartphone },
  { id: 'tg_tasks', label: 'TG Tasks', icon: Send },
  { id: 'promo_codes', label: 'Promo Codes', icon: Ticket },
  { id: 'pending_approvals', label: 'Task Approvals', icon: Clock },
  { id: 'referrals', label: 'Referral Link', icon: Share2 },
  { id: 'redeem_options', label: 'Redeem Options', icon: Gift },
  { id: 'payouts', label: 'Payout Queue', icon: WalletCards },
  { id: 'users', label: 'Members', icon: Users },
];

interface AdminPanelProps {
  state: MiniXState;
  onExitAdmin: () => void;
  onInitDefaults: () => Promise<void>;
  onSaveSettings: (settings: TaskSettingsDoc) => Promise<void>;
  onSaveTask: (
    task: Omit<RewardTask, 'id' | 'createdAt' | 'completionsCount'> & {
      id?: string;
      createdAt?: string;
      completionsCount?: number;
    },
  ) => Promise<void>;
  onToggleTask: (taskId: string, isActive: boolean) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onSendMessage: (payload: {
    submissionId: string;
    userId: string;
    taskTitle: string;
    text: string;
    rules?: string;
    copyableText?: string;
  }) => Promise<void>;
  onDecideSubmission: (
    submissionId: string,
    decision: 'approved' | 'rejected',
    note?: string,
  ) => Promise<void>;
  onSendLiveCode: (params: {
    sessionId: string;
    userId: string;
    category: 'wb' | 'tg';
    code: string;
    note?: string;
  }) => Promise<void>;
  onSendLiveNumberAndMsg: (params: {
    sessionId: string;
    userId: string;
    category: 'wb' | 'tg';
    numberText: string;
    bottomMessage: string;
  }) => Promise<void>;
  onDecideLiveSession: (params: {
    sessionId: string;
    decision: 'approved' | 'rejected';
    adminNote?: string;
  }) => Promise<void>;
  onSavePromo: (promo: Omit<PromoCode, 'id' | 'usedCount' | 'createdAt'>) => Promise<void>;
  onTogglePromo: (codeId: string, isEnabled: boolean) => Promise<void>;
  onDeletePromo: (codeId: string) => Promise<void>;
  onAddRedeemOption: (option: Omit<RedeemOption, 'id' | 'sortOrder'>) => Promise<void>;
  onToggleRedeemOption: (optionId: string, isEnabled: boolean) => Promise<void>;
  onDeleteRedeemOption: (optionId: string) => Promise<void>;
  onPayoutDecision: (requestId: string, status: 'approved' | 'rejected', note: string) => Promise<void>;
  onSendNotification: (params: {
    recipientIds: string[];
    title: string;
    message: string;
    imageUrl?: string;
    category: 'rewards' | 'payouts' | 'account';
  }) => Promise<number>;
  onSaveAutoNotify: (config: AutoNotifyConfig) => Promise<void>;
  onMarkAdminAlertRead: (alertId: string) => Promise<void>;
  onMarkAllAdminAlertsRead: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  state,
  onExitAdmin,
  onInitDefaults,
  onSaveSettings,
  onSaveTask,
  onToggleTask,
  onDeleteTask,
  onSendMessage,
  onDecideSubmission,
  onSendLiveCode,
  onSendLiveNumberAndMsg,
  onDecideLiveSession,
  onSavePromo,
  onTogglePromo,
  onDeletePromo,
  onAddRedeemOption,
  onToggleRedeemOption,
  onDeleteRedeemOption,
  onPayoutDecision,
  onSendNotification,
  onSaveAutoNotify,
  onMarkAdminAlertRead,
  onMarkAllAdminAlertsRead,
  onNotify,
}) => {
  const [section, setSection] = useState<AdminSectionId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifyTargetUid, setNotifyTargetUid] = useState<string | null>(null);

  // Schedule & Daily Bonus Editor State
  const [wbSched, setWbSched] = useState<ScheduleWindow>(state.taskSettings.wbSchedule);
  const [tgSched, setTgSched] = useState<ScheduleWindow>(state.taskSettings.tgSchedule);
  const [dailyEnabled, setDailyEnabled] = useState(state.taskSettings.dailyBonus.enabled);
  const [streakReset, setStreakReset] = useState(state.taskSettings.dailyBonus.streakResetEnabled);
  const [dailyRewards, setDailyRewards] = useState<string[]>(
    state.taskSettings.dailyBonus.rewards.map((n) => n.toFixed(2)),
  );
  const [tgChannelLink, setTgChannelLink] = useState(state.taskSettings.telegramChannelLink);

  // Referral Download Link & Share Message Editor State
  const [refDownloadUrl, setRefDownloadUrl] = useState(
    state.taskSettings.referralDownloadUrl ?? '',
  );
  const [refShareMessage, setRefShareMessage] = useState(
    state.taskSettings.referralShareMessage ?? '',
  );
  const [refBonusCoins, setRefBonusCoins] = useState(
    String(state.taskSettings.coinConfig?.referralBonusCoins ?? 0.5),
  );
  const [savingReferral, setSavingReferral] = useState(false);
  const refDirtyRef = useRef(false);

  useEffect(() => {
    if (refDirtyRef.current) return;
    setRefDownloadUrl(state.taskSettings.referralDownloadUrl ?? '');
    setRefShareMessage(state.taskSettings.referralShareMessage ?? '');
    setRefBonusCoins(
      Number(state.taskSettings.coinConfig?.referralBonusCoins ?? 0.5).toFixed(2),
    );
  }, [
    state.taskSettings.referralDownloadUrl,
    state.taskSettings.referralShareMessage,
    state.taskSettings.coinConfig?.referralBonusCoins,
  ]);

  // Task Modal State
  const [taskModalCategory, setTaskModalCategory] = useState<SubmissionCategory | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskActive, setEditingTaskActive] = useState<boolean>(true);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskInstructions, setTaskInstructions] = useState('');
  const [taskRules, setTaskRules] = useState('');
  const [taskCopyText, setTaskCopyText] = useState('');
  const [taskReward, setTaskReward] = useState('0.20');
  const [taskMobileReq, setTaskMobileReq] = useState(false);
  const [taskProofReq, setTaskProofReq] = useState(false);
  const [taskProofLabel, setTaskProofLabel] = useState('Registered username / screenshot ID');
  const [taskAppName, setTaskAppName] = useState('');
  const [taskAppSubType, setTaskAppSubType] = useState<AppTaskSubType>('App Download');
  const [taskDownloadUrl, setTaskDownloadUrl] = useState('');
  const [taskMediaUrl, setTaskMediaUrl] = useState('');
  const [taskMediaType, setTaskMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingTask, setSavingTask] = useState(false);

  // Live Submission Message Modal
  const [activeSub, setActiveSub] = useState<TaskSubmission | null>(null);
  const [msgText, setMsgText] = useState('');
  const [msgRules, setMsgRules] = useState('');
  const [msgCopy, setMsgCopy] = useState('');
  const [msgLoading, setMsgLoading] = useState(false);

  // Promo Modal
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoReward, setPromoReward] = useState('0.20');
  const [promoLimit, setPromoLimit] = useState('100');
  const [promoExpiry, setPromoExpiry] = useState('');
  const [promoTgLink, setPromoTgLink] = useState(state.taskSettings.telegramChannelLink);
  const [promoDesc, setPromoDesc] = useState('');

  // Redeem Option Modal
  const [optModalOpen, setOptModalOpen] = useState(false);
  const [optName, setOptName] = useState('');
  const [optShort, setOptShort] = useState('');
  const [optDesc, setOptDesc] = useState('');
  const [optField, setOptField] = useState<RedeemFieldType>('email');
  const [optMinCoins, setOptMinCoins] = useState('20');
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const [subTimeFilter, setSubTimeFilter] = useState<'all' | '24h' | '7d'>('all');
  const [decidingSubId, setDecidingSubId] = useState<string | null>(null);

  useEffect(() => {
    const needsLiveTicker =
      section === 'payouts' ||
      section === 'submissions' ||
      section === 'pending_approvals' ||
      section === 'approved_tasks' ||
      section === 'rejected_tasks' ||
      section === 'overview';
    if (!needsLiveTicker) return;
    setLiveNowMs(Date.now());
    const timer = window.setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [section]);

  const formatAdminError = (err: unknown, fallback: string): string => {
    if (err instanceof Error && err.message) {
      if (err.message.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed?.error) return parsed.error;
        } catch {
          // fall through
        }
      }
      return err.message;
    }
    return fallback;
  };

  const handleCopyValue = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      onNotify(`Copied: ${value}`, 'success');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Select & copy manually.', 'error');
    }
  };

  const pendingSubCount = state.submissions.filter((s) => s.status === 'pending').length;
  const approvedSubCount = state.submissions.filter((s) => s.status === 'approved').length;
  const rejectedSubCount = state.submissions.filter((s) => s.status === 'rejected').length;
  const pendingPayoutCount = state.redemptionRequests.filter((r) => r.status === 'pending').length;
  const unreadAdminAlerts = state.adminAlerts.filter((a) => !a.isRead).length;

  const openTaskCreator = (category: SubmissionCategory, existing?: RewardTask) => {
    setTaskModalCategory(category);
    setEditingTaskId(existing?.id ?? null);
    setEditingTaskActive(existing?.isActive ?? true);
    setTaskTitle(existing?.title ?? '');
    setTaskDesc(existing?.description ?? '');
    setTaskInstructions(existing?.instructions ?? '');
    setTaskRules(existing?.rulesText ?? '');
    setTaskCopyText(existing?.copyableText ?? '');
    setTaskReward(existing ? existing.rewardCoins.toFixed(2) : '0.20');
    setTaskMobileReq(existing?.requireMobile ?? false);
    setTaskProofReq(existing?.requireProof ?? false);
    setTaskProofLabel(existing?.proofLabel ?? 'Registered username / ID');
    setTaskAppName(existing?.appName ?? '');
    setTaskAppSubType(existing?.appSubType ?? 'App Download');
    setTaskDownloadUrl(existing?.downloadUrl ?? '');
    setTaskMediaUrl(existing?.demoMediaUrl ?? '');
    setTaskMediaType(existing?.demoMediaType ?? 'none');
  };

  const handleMediaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const url = await uploadTaskMedia(file, 'task_media');
      setTaskMediaUrl(url);
      setTaskMediaType(file.type.startsWith('video/') ? 'video' : 'image');
      onNotify('Media uploaded to Firebase Storage.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Storage upload failed.', 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const submitTaskForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!taskModalCategory) return;
    const reward = Number.parseFloat(taskReward);
    if (taskTitle.trim().length < 2) {
      onNotify('Enter a task title.', 'error');
      return;
    }
    if (Number.isNaN(reward) || reward <= 0 || reward > 100) {
      onNotify('Enter a valid coin reward between 0.01 and 100.00.', 'error');
      return;
    }
    if (taskModalCategory === 'app' && taskDownloadUrl.trim()) {
      try {
        const parsed = new URL(taskDownloadUrl.trim());
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          onNotify('Download link must begin with https:// or http://', 'error');
          return;
        }
      } catch {
        onNotify('Enter a valid https:// or http:// download link.', 'error');
        return;
      }
    }
    setSavingTask(true);
    try {
      await onSaveTask({
        ...(editingTaskId ? { id: editingTaskId } : {}),
        title: taskTitle.trim(),
        subtitle:
          taskModalCategory === 'wb' || taskModalCategory === 'tg'
            ? 'Live Approval · Timed Window'
            : taskModalCategory === 'copy'
              ? 'Copy & Confirm · Fast Verification'
              : taskAppSubType,
        description: taskDesc.trim() || 'Follow instructions carefully to earn fractional coins.',
        instructions: taskInstructions.trim(),
        rulesText: taskRules.trim(),
        copyableText: taskCopyText.trim(),
        category: taskModalCategory,
        ...(taskModalCategory === 'app'
          ? { appSubType: taskAppSubType, appName: taskAppName.trim(), downloadUrl: taskDownloadUrl.trim() }
          : {}),
        demoMediaUrl: taskMediaUrl.trim(),
        demoMediaType: taskMediaUrl.trim() ? taskMediaType : 'none',
        requireMobile: taskMobileReq,
        requireProof: taskProofReq,
        proofLabel: taskProofLabel.trim(),
        rewardCoins: Math.round((reward + Number.EPSILON) * 100) / 100,
        estimatedMinutes: taskModalCategory === 'copy' ? 1 : 3,
        steps:
          taskModalCategory === 'copy'
            ? ['Copy the provided text or number', 'Tap Confirm below', 'Wait for verification']
            : taskModalCategory === 'wb' || taskModalCategory === 'tg'
              ? ['Submit task request', 'Follow live message & rules', 'Tap Okay for review']
              : ['Open the offer link', 'Complete the required action', 'Submit proof for review'],
        dailyCap: 1,
        isActive: editingTaskId ? editingTaskActive : true,
      });
      setTaskModalCategory(null);
      onNotify(editingTaskId ? 'Task updated.' : 'Task published live.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save task.', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleSaveSchedule = async (type: 'wb' | 'tg') => {
    try {
      await onSaveSettings({
        ...state.taskSettings,
        wbSchedule: type === 'wb' ? wbSched : state.taskSettings.wbSchedule,
        tgSchedule: type === 'tg' ? tgSched : state.taskSettings.tgSchedule,
      });
      onNotify(`${type.toUpperCase()} schedule saved live.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save schedule.', 'error');
    }
  };

  const handleSaveDailyBonus = async () => {
    const parsed = dailyRewards.map((v) => {
      const n = Number.parseFloat(v);
      return Number.isNaN(n) || n <= 0 ? 0.12 : Math.round((n + Number.EPSILON) * 100) / 100;
    });
    try {
      await onSaveSettings({
        ...state.taskSettings,
        dailyBonus: {
          enabled: dailyEnabled,
          rewards: parsed,
          streakResetEnabled: streakReset,
        },
        telegramChannelLink: tgChannelLink.trim(),
      });
      onNotify('Daily Bonus & Telegram settings saved.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    }
  };

  const handleSaveReferralSettings = async () => {
    const raw = refDownloadUrl.trim();
    let normalized = '';
    if (raw) {
      normalized = normalizeStartUrl(raw);
      if (!normalized) {
        onNotify(
          'Please enter a valid Play Store, GitHub, or https:// download link.',
          'error',
        );
        return;
      }
    }
    const parsedBonus = Number.parseFloat(refBonusCoins);
    if (Number.isNaN(parsedBonus) || parsedBonus < 0 || parsedBonus > 50) {
      onNotify('Enter a valid referral bonus between 0.00 and 50.00 coins.', 'error');
      return;
    }
    const cleanBonus = Math.round((parsedBonus + Number.EPSILON) * 100) / 100;
    setSavingReferral(true);
    try {
      await onSaveSettings({
        ...state.taskSettings,
        referralDownloadUrl: normalized,
        referralShareMessage: refShareMessage.trim(),
        coinConfig: {
          ...state.taskSettings.coinConfig,
          referralBonusCoins: cleanBonus,
        },
      });
      refDirtyRef.current = false;
      setRefDownloadUrl(normalized);
      setRefBonusCoins(cleanBonus.toFixed(2));
      onNotify(`Referral settings saved! Bonus set to +${cleanBonus.toFixed(2)} coins.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save referral settings.',
        'error',
      );
    } finally {
      setSavingReferral(false);
    }
  };

  const handlePasteReferralUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        refDirtyRef.current = true;
        setRefDownloadUrl(text.trim());
        onNotify('Link pasted!', 'info');
      } else {
        onNotify('Clipboard is empty.', 'info');
      }
    } catch {
      onNotify('Paste directly in the link box.', 'info');
    }
  };

  const handleSendLiveMsg = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeSub) return;
    setMsgLoading(true);
    try {
      await onSendMessage({
        submissionId: activeSub.id,
        userId: activeSub.userId,
        taskTitle: activeSub.taskTitle,
        text: msgText,
        rules: msgRules,
        copyableText: msgCopy,
      });
      setActiveSub(null);
      onNotify('Live instructions sent to user screen.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send message.', 'error');
    } finally {
      setMsgLoading(false);
    }
  };

  const handleCreatePromo = async (event: React.FormEvent) => {
    event.preventDefault();
    const reward = Number.parseFloat(promoReward);
    const limit = Number.parseInt(promoLimit, 10);
    if (promoCode.trim().length < 3 || Number.isNaN(reward) || reward <= 0 || Number.isNaN(limit) || limit < 1) {
      onNotify('Fill code, valid reward coins, and usage limit.', 'error');
      return;
    }
    try {
      await onSavePromo({
        code: promoCode.trim().toUpperCase(),
        rewardCoins: reward,
        usageLimit: limit,
        expiresAt: promoExpiry ? new Date(promoExpiry).toISOString() : '',
        telegramLink: promoTgLink.trim(),
        description: promoDesc.trim(),
        isEnabled: true,
      });
      setPromoModalOpen(false);
      setPromoCode('');
      setPromoDesc('');
      onNotify('Promo code published.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create promo code.', 'error');
    }
  };

  const handleCreateRedeemOpt = async (event: React.FormEvent) => {
    event.preventDefault();
    const minCoins = Number.parseFloat(optMinCoins);
    if (optName.trim().length < 2 || optShort.trim().length < 2 || Number.isNaN(minCoins)) {
      onNotify('Provide valid option details.', 'error');
      return;
    }
    try {
      await onAddRedeemOption({
        name: optName.trim(),
        shortLabel: optShort.trim(),
        description: optDesc.trim() || 'Configurable payout option.',
        providerType: 'custom',
        inputLabel: optField === 'upi' ? 'UPI ID' : optField === 'phone' ? 'Mobile Number' : 'Email',
        inputPlaceholder: optField === 'upi' ? 'name@okaxis' : optField === 'phone' ? '9876543210' : 'you@example.com',
        fieldType: optField,
        minCoins,
        denominationsInr: [Math.max(10, Math.round(coinsToInr(minCoins, state.config.coinsPerInr))), 25, 50, 100],
        processingEta: '24–48 hours',
        isEnabled: true,
      });
      setOptModalOpen(false);
      setOptName('');
      setOptShort('');
      setOptDesc('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save option.', 'error');
    }
  };

  const renderScheduleCard = (
    label: string,
    type: 'wb' | 'tg',
    sched: ScheduleWindow,
    setSched: React.Dispatch<React.SetStateAction<ScheduleWindow>>,
  ) => {
    const live = evaluateScheduleWindow(sched);
    return (
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F6F4FA]">{label} Timer & Schedule</h2>
            <p className="text-xs text-[#B4ABCA] mt-0.5">
              Status: <span className={live.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'}>{live.reason}</span> ({live.windowLabel})
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => handleSaveSchedule(type)}>
            Save Timer
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#867D9B] mb-1">Start Hour (0-23)</label>
            <input
              type="number"
              min={0}
              max={23}
              value={sched.startHour}
              onChange={(e) => setSched({ ...sched, startHour: Number(e.target.value) })}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#867D9B] mb-1">Start Minute</label>
            <input
              type="number"
              min={0}
              max={59}
              value={sched.startMinute}
              onChange={(e) => setSched({ ...sched, startMinute: Number(e.target.value) })}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#867D9B] mb-1">End Hour (0-23)</label>
            <input
              type="number"
              min={0}
              max={23}
              value={sched.endHour}
              onChange={(e) => setSched({ ...sched, endHour: Number(e.target.value) })}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#867D9B] mb-1">Mode Override</label>
            <select
              value={sched.forceStatus}
              onChange={(e) => setSched({ ...sched, forceStatus: e.target.value as ScheduleWindow['forceStatus'] })}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            >
              <option value="auto">Auto Timer</option>
              <option value="open">Force Open</option>
              <option value="closed">Force Closed</option>
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-sm text-[#F6F4FA] cursor-pointer">
          <input
            type="checkbox"
            checked={sched.openAllDaySunday}
            onChange={(e) => setSched({ ...sched, openAllDaySunday: e.target.checked })}
            className="h-4 w-4 accent-[#D4AF37]"
          />
          <span>Open all day on Sunday (24 hours)</span>
        </label>
      </Card>
    );
  };

  const renderTaskCategoryTable = (category: SubmissionCategory, heading: string) => {
    const items = state.tasks.filter((t) => t.category === category);
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#F6F4FA]">{heading} ({items.length})</h2>
          <Button
            variant="primary"
            size="sm"
            onClick={() => openTaskCreator(category)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add {category.toUpperCase()} Task
          </Button>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title={`No ${category.toUpperCase()} tasks yet`}
            description="Create your first task above to publish it live to all MINI X users."
            actionLabel={`Create ${category.toUpperCase()} Task`}
            onAction={() => openTaskCreator(category)}
          />
        ) : (
          <div className="rounded-2xl luxury-surface overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-[#867D9B]">
                  <th className="py-3.5 px-5">Task</th>
                  <th className="py-3.5 px-4 text-right">Reward</th>
                  <th className="py-3.5 px-4">Settings</th>
                  <th className="py-3.5 px-4 text-right">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {items.map((task) => (
                  <tr key={task.id}>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#F6F4FA]">{task.title}</div>
                      <div className="text-xs text-[#867D9B] truncate max-w-xs">{task.description}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#F0D27D]">
                      {formatCoins(task.rewardCoins)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B4ABCA]">
                      {task.requireMobile ? 'Mobile ON' : 'Mobile OFF'}
                      {task.appSubType ? ` · ${task.appSubType}` : ''}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-medium">
                      <span className={task.isActive ? 'text-[#34D399]' : 'text-[#867D9B]'}>
                        {task.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openTaskCreator(category, task)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#1C152B] text-xs text-[#B79CED] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id, !task.isActive)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#23163A] text-xs text-[#F6F4FA] cursor-pointer"
                        >
                          {task.isActive ? 'Pause' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-[#FCA5A5] hover:bg-[#3A161F] cursor-pointer"
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const renderSubmissionsTable = (
    filterStatus: 'all' | 'pending' | 'approved' | 'rejected',
    showSummaryHeader = true,
  ) => {
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const SEVEN_DAYS_MS = 7 * ONE_DAY_MS;
    const statusList =
      filterStatus === 'all'
        ? state.submissions
        : state.submissions.filter((s) => s.status === filterStatus);

    const pendingTotal = state.submissions.filter((s) => s.status === 'pending').length;
    const approvedTotal = state.submissions.filter((s) => s.status === 'approved').length;
    const last24hTotal = state.submissions.filter((s) => {
      const ts = new Date(s.createdAt).getTime();
      return !Number.isNaN(ts) && liveNowMs - ts <= ONE_DAY_MS;
    }).length;
    const last7dTotal = state.submissions.filter((s) => {
      const ts = new Date(s.createdAt).getTime();
      return !Number.isNaN(ts) && liveNowMs - ts <= SEVEN_DAYS_MS;
    }).length;

    const list = statusList.filter((s) => {
      if (subTimeFilter === 'all') return true;
      const ts = new Date(s.createdAt).getTime();
      if (Number.isNaN(ts)) return false;
      return liveNowMs - ts <= (subTimeFilter === '24h' ? ONE_DAY_MS : SEVEN_DAYS_MS);
    });

    const runDecision = async (
      sub: TaskSubmission,
      decision: 'approved' | 'rejected',
      note?: string,
    ) => {
      if (decidingSubId) return;
      setDecidingSubId(sub.id);
      try {
        await onDecideSubmission(sub.id, decision, note);
        if (decision === 'approved') {
          onNotify(
            `Approved & credited +${formatCoins(sub.rewardCoins)} coins to ${sub.userName}!`,
            'success',
          );
        } else {
          onNotify(`Rejected submission from ${sub.userName}.`, 'info');
        }
      } catch (err) {
        onNotify(
          formatAdminError(err, decision === 'approved' ? 'Approval failed.' : 'Rejection failed.'),
          'error',
        );
      } finally {
        setDecidingSubId(null);
      }
    };

    return (
      <div className="space-y-4 animate-fade-up">
        {showSummaryHeader && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setSubTimeFilter('all');
                  setSection('pending_approvals');
                }}
                className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer ${
                  filterStatus === 'pending'
                    ? 'bg-[#36250B] border-[#FBBF24]/70'
                    : 'bg-[#171024] border-white/10 hover:border-[#FBBF24]/45'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FCD34D]">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>Pending Tasks</span>
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-extrabold text-white">
                  {pendingTotal}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubTimeFilter('all');
                  setSection('approved_tasks');
                }}
                className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer ${
                  filterStatus === 'approved'
                    ? 'bg-[#0E2B22] border-[#34D399]/70'
                    : 'bg-[#171024] border-white/10 hover:border-[#34D399]/45'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6EE7B7]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Approved Tasks</span>
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-extrabold text-white">
                  {approvedTotal}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubTimeFilter((cur) => (cur === '24h' ? 'all' : '24h'))
                }
                className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer ${
                  subTimeFilter === '24h'
                    ? 'bg-[#28164F] border-[#C084FC]/80'
                    : 'bg-[#171024] border-white/10 hover:border-[#C084FC]/45'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D8B4FE]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>24 Hours</span>
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-extrabold text-white">
                  {last24hTotal}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSubTimeFilter((cur) => (cur === '7d' ? 'all' : '7d'))
                }
                className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer ${
                  subTimeFilter === '7d'
                    ? 'bg-[#33240B] border-[#F5B727]/80'
                    : 'bg-[#171024] border-white/10 hover:border-[#F5B727]/45'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FFE066]">
                  <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Last 7 Days</span>
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-extrabold text-white">
                  {last7dTotal}
                </div>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'pending_approvals', label: 'Pending', active: filterStatus === 'pending' },
                  { id: 'approved_tasks', label: 'Approved', active: filterStatus === 'approved' },
                  { id: 'rejected_tasks', label: 'Rejected', active: filterStatus === 'rejected' },
                  { id: 'submissions', label: 'All Tasks', active: filterStatus === 'all' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    tab.active
                      ? 'bg-[#F5B727] border-[#F5B727] text-[#1A0D02]'
                      : 'bg-[#140B29] border-purple-400/25 text-[#E9D5FF] hover:border-[#F5B727]/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              {subTimeFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSubTimeFilter('all')}
                  className="min-h-[34px] px-3 rounded-full bg-[#2B145B] border border-purple-300/40 text-xs font-semibold text-[#FFE066] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{subTimeFilter === '24h' ? 'Filter: 24h' : 'Filter: 7 Days'}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </>
        )}

        {list.length === 0 ? (
          <EmptyState
            title={`No ${filterStatus === 'all' ? '' : filterStatus + ' '}submissions yet`}
            description="Live user submissions yahan real-time me bina refresh ke dikhengi."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {list.map((sub) => {
              const proofImg = toSafeMediaUrl(sub.proofImageUrl);
              const isBusy = decidingSubId === sub.id;
              return (
                <div
                  key={sub.id}
                  className={`rounded-2xl p-4 bg-gradient-to-b from-[#1A0F35] to-[#110924] border space-y-3 ${
                    sub.status === 'approved'
                      ? 'border-[#34D399]/35'
                      : sub.status === 'rejected'
                        ? 'border-[#F87171]/35'
                        : 'border-purple-400/30'
                  }`}
                >
                  {/* Top Row: User + Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{sub.userName}</div>
                      <div className="text-[11px] text-[#9E92B8] font-mono truncate">
                        {formatDateTimeWithSeconds(sub.createdAt)} ·{' '}
                        <span className="text-[#FFE066]">
                          {formatElapsedSince(sub.createdAt, liveNowMs)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize shrink-0 ${
                        sub.status === 'approved'
                          ? 'bg-[#102E24] border border-[#34D399]/40 text-[#6EE7B7]'
                          : sub.status === 'rejected'
                            ? 'bg-[#38141E] border border-[#F87171]/40 text-[#FCA5A5]'
                            : 'bg-[#36260B] border border-[#FBBF24]/45 text-[#FCD34D]'
                      }`}
                    >
                      {sub.status}
                    </span>
                  </div>

                  {/* Task & Reward */}
                  <div className="rounded-xl p-3 bg-[#0C061C] border border-white/[0.07] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F6F4FA] truncate">
                        {sub.taskTitle}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#9E92B8]">
                        <span className="uppercase font-semibold text-[#C4A8FF]">
                          {sub.category}
                        </span>
                        <span>·</span>
                        <span className={sub.okayClicked ? 'text-[#34D399]' : 'text-[#8E82AA]'}>
                          {sub.okayClicked ? 'Okay Clicked' : 'Waiting Okay'}
                        </span>
                      </div>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-[#3A280A] border border-[#F5B727]/50 font-mono tabular-nums text-xs sm:text-sm font-extrabold text-[#FFE066] shrink-0">
                      +{formatCoins(sub.rewardCoins)}
                    </div>
                  </div>

                  {/* Proof Details & Screenshot */}
                  {(sub.mobileNumber || sub.proofText || proofImg) && (
                    <div className="space-y-2">
                      {(sub.mobileNumber || sub.proofText) && (
                        <div className="text-xs text-[#D6CBEF] bg-[#140B29] rounded-xl px-3 py-2 border border-white/[0.06] break-all font-mono">
                          {sub.mobileNumber || sub.proofText}
                        </div>
                      )}
                      {proofImg && (
                        <button
                          type="button"
                          onClick={() => setPreviewProofUrl(proofImg)}
                          className="w-full rounded-xl overflow-hidden border border-[#F5B727]/40 bg-[#090514] flex items-center gap-3 p-2 hover:border-[#F5B727] transition-colors cursor-pointer text-left"
                        >
                          <img
                            src={proofImg}
                            alt="User submitted proof"
                            className="h-14 w-14 rounded-lg object-cover shrink-0 border border-white/15"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#FFE066]">
                              View Proof Screenshot
                            </div>
                            <div className="text-[11px] text-[#C3B8DE]">
                              Tap karke fullscreen me check karein
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Admin Note if already rejected/reviewed */}
                  {sub.adminNote && sub.status !== 'pending' && (
                    <div className="text-[11px] text-[#C3B8DE] italic px-1">
                      Note: {sub.adminNote}
                    </div>
                  )}

                  {/* Action Buttons (Full width, zero swipe needed) */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSub(sub);
                        setMsgText(sub.adminMessage || '');
                        setMsgRules(sub.adminRules || '');
                        setMsgCopy(sub.copyableText || '');
                      }}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#27164A] border border-purple-400/35 text-xs font-bold text-[#E9D5FF] hover:bg-[#351E66] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Message</span>
                    </button>

                    {sub.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void runDecision(sub, 'approved')}
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0F3B2D] border border-[#34D399]/50 text-xs font-bold text-[#6EE7B7] hover:bg-[#14523E] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isBusy ? 'Wait…' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void runDecision(sub, 'rejected', 'Rejected by admin review.')
                          }
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#421521] border border-[#F87171]/50 text-xs font-bold text-[#FCA5A5] hover:bg-[#5B1C2D] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <BrandMark size="sm" />
          <div className="mt-1.5 text-[11px] font-medium text-[#F0D27D]">Admin Panel</div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#B4ABCA]"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            section === item.id ||
            (item.id === 'pending_approvals' &&
              (section === 'submissions' ||
                section === 'approved_tasks' ||
                section === 'rejected_tasks'));
          const badge =
            item.id === 'notifications'
              ? unreadAdminAlerts
              : item.id === 'wb_tasks'
                ? state.liveSessions.filter((s) => s.category === 'wb' && s.status === 'active').length
                : item.id === 'tg_tasks'
                  ? state.liveSessions.filter((s) => s.category === 'tg' && s.status === 'active').length
                  : item.id === 'pending_approvals'
                    ? pendingSubCount
                    : item.id === 'payouts'
                      ? pendingPayoutCount
                      : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full min-h-[40px] px-3 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                active
                  ? 'bg-[#23163A] text-[#F0D27D] hairline-gold font-medium'
                  : 'text-[#B4ABCA] hover:text-[#F6F4FA] hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {badge > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-[#F0D27D]">{badge}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/[0.06]">
        <Button
          variant="secondary"
          size="md"
          fullWidth
          onClick={onExitAdmin}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to App
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#08070B] text-[#F6F4FA] flex">
      <aside className="hidden lg:flex w-[264px] shrink-0 flex-col bg-[#0D0A14] border-r border-white/[0.07] sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 flex"
          onClick={(e) => e.target === e.currentTarget && setMobileMenuOpen(false)}
        >
          <aside className="w-[272px] max-w-[85vw] h-full bg-[#0D0A14] border-r border-white/[0.08]">
            {renderSidebar()}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 bg-[#08070B]/92 backdrop-blur-md border-b border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#B4ABCA]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm font-semibold text-[#F6F4FA] truncate">
              {NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Task Approvals'}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onExitAdmin}>
            Exit Admin
          </Button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto space-y-6">
          {section === 'overview' && (
            <div className="space-y-6">
              <AdminLiveDataSection
                state={state}
                onJumpSection={(target) => {
                  setNotifyTargetUid(null);
                  setSection(target);
                }}
                onMessageUser={(uid) => {
                  setNotifyTargetUid(uid);
                  setSection('notifications');
                }}
                onInitDefaults={onInitDefaults}
              />

              <div className="space-y-3">
                <h2 className="text-base font-semibold text-[#F8F6FC]">Latest Pending Submissions</h2>
                {renderSubmissionsTable('pending', false)}
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <AdminNotificationsSection
              state={state}
              preselectedUid={notifyTargetUid}
              onSendNotification={onSendNotification}
              onSaveAutoNotify={onSaveAutoNotify}
              onMarkAdminAlertRead={onMarkAdminAlertRead}
              onMarkAllAdminAlertsRead={onMarkAllAdminAlertsRead}
              onJumpSection={(target) => {
                setNotifyTargetUid(null);
                setSection(target);
              }}
              onNotify={onNotify}
            />
          )}

          {section === 'daily_bonus' && (
            <Card className="space-y-5 animate-fade-up">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold text-[#F6F4FA]">Daily Bonus Configuration</h1>
                  <p className="text-xs text-[#B4ABCA] mt-0.5">
                    Configure fractional coin rewards for Days 1–7 and streak rules.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={handleSaveDailyBonus}>
                  Save Changes
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-3">
                {dailyRewards.map((val, idx) => (
                  <div key={idx}>
                    <label className="block text-[11px] text-[#867D9B] mb-1">Day {idx + 1}</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={val}
                      onChange={(e) => {
                        const copy = [...dailyRewards];
                        copy[idx] = e.target.value;
                        setDailyRewards(copy);
                      }}
                      className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs text-[#B4ABCA] mb-1">Default Telegram Channel Link</label>
                <input
                  value={tgChannelLink}
                  onChange={(e) => setTgChannelLink(e.target.value)}
                  placeholder="https://t.me/yourchannel"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
                />
              </div>
              <div className="flex flex-wrap gap-6 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dailyEnabled}
                    onChange={(e) => setDailyEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <span>Enable Daily Bonus</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={streakReset}
                    onChange={(e) => setStreakReset(e.target.checked)}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <span>Reset streak when a day is missed</span>
                </label>
              </div>
            </Card>
          )}

          {section === 'wb_tasks' && (
            <LiveReplyAdminSection
              key="wb"
              category="wb"
              config={state.taskSettings.wbTaskConfig}
              schedule={state.taskSettings.wbSchedule}
              sessions={state.liveSessions.filter((s) => s.category === 'wb')}
              onSaveConfigAndSchedule={async (cfg: LiveTaskConfig, sch: ScheduleWindow) => {
                await onSaveSettings({
                  ...state.taskSettings,
                  wbTaskConfig: cfg,
                  wbSchedule: sch,
                });
              }}
              onSendCode={onSendLiveCode}
              onSendNumberAndMsg={onSendLiveNumberAndMsg}
              onDecideSession={onDecideLiveSession}
              onNotify={onNotify}
            />
          )}

          {section === 'tg_tasks' && (
            <LiveReplyAdminSection
              key="tg"
              category="tg"
              config={state.taskSettings.tgTaskConfig}
              schedule={state.taskSettings.tgSchedule}
              sessions={state.liveSessions.filter((s) => s.category === 'tg')}
              onSaveConfigAndSchedule={async (cfg: LiveTaskConfig, sch: ScheduleWindow) => {
                await onSaveSettings({
                  ...state.taskSettings,
                  tgTaskConfig: cfg,
                  tgSchedule: sch,
                });
              }}
              onSendCode={onSendLiveCode}
              onSendNumberAndMsg={onSendLiveNumberAndMsg}
              onDecideSession={onDecideLiveSession}
              onNotify={onNotify}
            />
          )}

          {section === 'app_tasks' && (
            <AdminAppTaskBuilder
              tasks={state.tasks.filter((t) => t.category === 'app')}
              carouselSeconds={state.taskSettings.appTaskCarouselSeconds ?? 2}
              onSaveCarouselSeconds={async (secs) => {
                await onSaveSettings({
                  ...state.taskSettings,
                  appTaskCarouselSeconds: secs,
                });
              }}
              onSaveTask={onSaveTask}
              onToggleTask={onToggleTask}
              onDeleteTask={onDeleteTask}
              onNotify={onNotify}
            />
          )}

          {section === 'promo_codes' && (
            <div className="space-y-6 animate-fade-up">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-[#F6F4FA]">Promo Codes</h1>
                  <p className="text-xs text-[#B4ABCA]">Create codes with usage limits, expiry date, and Telegram link.</p>
                </div>
                <Button variant="primary" size="sm" onClick={() => setPromoModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                  New Promo Code
                </Button>
              </div>

              {state.promoCodes.length === 0 ? (
                <EmptyState title="No promo codes yet" description="Create your first promo code to distribute on Telegram." />
              ) : (
                <div className="rounded-2xl luxury-surface overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[660px]">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-xs text-[#867D9B]">
                        <th className="py-3 px-5">Code</th>
                        <th className="py-3 px-4 text-right">Reward</th>
                        <th className="py-3 px-4 text-right">Usage</th>
                        <th className="py-3 px-4">Expiry</th>
                        <th className="py-3 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-sm">
                      {state.promoCodes.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-5 font-mono font-semibold text-[#F0D27D]">{p.code}</td>
                          <td className="py-3 px-4 text-right font-mono">{formatCoins(p.rewardCoins)}</td>
                          <td className="py-3 px-4 text-right font-mono text-[#B4ABCA]">{p.usedCount}/{p.usageLimit}</td>
                          <td className="py-3 px-4 text-xs text-[#867D9B]">{p.expiresAt ? formatRelativeDate(p.expiresAt) : 'No expiry'}</td>
                          <td className="py-3 px-5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => onTogglePromo(p.id, !p.isEnabled)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#23163A] text-xs cursor-pointer"
                            >
                              {p.isEnabled ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePromo(p.id)}
                              className="min-h-[32px] px-2 rounded-lg text-[#FCA5A5] hover:bg-[#3A161F] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-base font-semibold text-[#F6F4FA]">Redemption History ({state.promoRedemptions.length})</h2>
                {state.promoRedemptions.length === 0 ? (
                  <p className="text-sm text-[#867D9B]">No promo code redemptions recorded yet.</p>
                ) : (
                  <div className="rounded-2xl luxury-surface divide-y divide-white/[0.06]">
                    {state.promoRedemptions.map((rec) => (
                      <div key={rec.id} className="px-4 py-3 flex items-center justify-between text-sm">
                        <div>
                          <span className="font-mono font-semibold text-[#F0D27D] mr-2">{rec.code}</span>
                          <span className="text-[#F6F4FA]">{rec.userName}</span>
                          <span className="text-xs text-[#867D9B] ml-2">({rec.userEmail})</span>
                        </div>
                        <div className="font-mono text-[#34D399]">+{formatCoins(rec.rewardCoins)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'submissions' && renderSubmissionsTable('all')}
          {section === 'pending_approvals' && renderSubmissionsTable('pending')}
          {section === 'approved_tasks' && renderSubmissionsTable('approved')}
          {section === 'rejected_tasks' && renderSubmissionsTable('rejected')}

          {section === 'referrals' && (
            <div className="space-y-6 animate-fade-up max-w-3xl">
              <div className="space-y-1">
                <h1 className="text-2xl font-semibold text-[#F6F4FA]">
                  Referral System &amp; Link
                </h1>
                <p className="text-sm text-[#B4ABCA]">
                  Set the referral bonus coins, store/APK download link, and invite message. Bonus
                  automatically unlocks and credits only after the referred friend completes 5
                  approved WB tasks.
                </p>
              </div>

              <Card className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="admin-ref-bonus-coins"
                    className="text-xs font-semibold text-[#F0D27D] block"
                  >
                    Referral Bonus Coins (Auto-credited after 5 WB Tasks)
                  </label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <input
                      id="admin-ref-bonus-coins"
                      type="number"
                      step="0.01"
                      min="0"
                      max="50"
                      value={refBonusCoins}
                      onChange={(e) => {
                        refDirtyRef.current = true;
                        setRefBonusCoins(e.target.value);
                      }}
                      className="w-full sm:w-48 min-h-[46px] px-3.5 rounded-xl bg-[#0D061C] border border-[#F5B727]/45 font-mono text-base font-bold text-[#FFE066] focus:border-[#F5B727]"
                    />
                    <span className="text-xs text-[#C3B8DE]">
                      Live across the entire app. Friends join as <span className="text-[#FBBF24] font-semibold">Pending</span> and auto-approve once WB Tasks reach <span className="text-white font-semibold">5/5</span>.
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="admin-ref-download-url"
                      className="text-xs font-semibold text-[#F0D27D] flex items-center gap-1.5"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>App Download / Store Redirect Link</span>
                    </label>
                    <button
                      type="button"
                      onClick={handlePasteReferralUrl}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[#23163A] border border-purple-400/30 text-[11px] font-semibold text-[#E9D5FF] inline-flex items-center gap-1 hover:border-[#F5B727]/60 cursor-pointer"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      <span>Paste Link</span>
                    </button>
                  </div>
                  <textarea
                    id="admin-ref-download-url"
                    rows={1}
                    value={refDownloadUrl}
                    onChange={(e) => {
                      refDirtyRef.current = true;
                      setRefDownloadUrl(e.target.value);
                    }}
                    placeholder="https://play.google.com/store/apps/details?id=... or GitHub release APK link"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#0D061C] border border-purple-400/30 text-sm text-[#F8F6FC] placeholder:text-[#7E739B] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
                  />
                  <p className="text-[11px] text-[#9E93B8]">
                    When a user taps Copy Link or Share Now, their friend gets redirected directly
                    to this store/download link. Leave empty to fall back to the app web link.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="admin-ref-share-msg"
                      className="text-xs font-semibold text-[#F0D27D]"
                    >
                      Custom Invite Message (Optional)
                    </label>
                    {refShareMessage.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          refDirtyRef.current = true;
                          setRefShareMessage('');
                        }}
                        className="text-[11px] font-semibold text-[#C4B5FD] hover:text-[#FFE066] cursor-pointer"
                      >
                        Use Default Message
                      </button>
                    )}
                  </div>
                  <textarea
                    id="admin-ref-share-msg"
                    rows={3}
                    value={refShareMessage}
                    onChange={(e) => {
                      refDirtyRef.current = true;
                      setRefShareMessage(e.target.value);
                    }}
                    placeholder={DEFAULT_REFERRAL_SHARE_MESSAGE}
                    autoCapitalize="sentences"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D061C] border border-purple-400/30 text-sm text-[#F8F6FC] placeholder:text-[#7E739B] focus:border-[#F5B727]"
                  />
                  <p className="text-[11px] text-[#9E93B8]">
                    User&apos;s Referral Code and your Download Link are automatically added below
                    this message.
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#D8B4FE]">
                      Live Share Preview
                    </span>
                    {normalizeStartUrl(refDownloadUrl) && (
                      <a
                        href={normalizeStartUrl(refDownloadUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#FFE066] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>Test Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[#E9D5FF] bg-[#0B0616] border border-purple-400/20 rounded-xl p-3.5">
                    {buildReferralShareMessage({
                      referralCode: 'MX-DEMO',
                      downloadUrl:
                        normalizeStartUrl(refDownloadUrl) || 'https://your-store-link.com/minix',
                      customMessage: refShareMessage,
                    })}
                  </pre>
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="md"
                    isLoading={savingReferral}
                    onClick={handleSaveReferralSettings}
                  >
                    Save Referral Settings
                  </Button>
                </div>
              </Card>

              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#F8F6FC]">
                    Recorded Referrals ({state.allReferrals.length})
                  </h2>
                  <span className="text-xs text-[#F0D27D] font-mono tabular-nums">
                    +{formatCoins(state.config.referralBonusCoins)} coins / 5 WB tasks
                  </span>
                </div>
                {state.allReferrals.length === 0 ? (
                  <p className="text-xs text-[#9E93B8]">
                    No user referrals recorded yet. New pending &amp; approved invites will appear
                    here live.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {state.allReferrals.slice(0, 50).map((r) => {
                      const done = Number(r.wbTasksCompleted || 0);
                      const req = Number(r.wbTasksRequired || 5);
                      const approved = r.status === 'qualified';
                      const friendIdLabel =
                        r.friendReferralCode || (r.friendUid ? r.friendUid.slice(0, 8) : '');
                      return (
                        <div
                          key={r.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-[#F6F4FA] truncate">
                              {r.friendName}{' '}
                              {friendIdLabel && (
                                <span className="font-mono text-[11px] text-[#FFE066]">
                                  (ID: {friendIdLabel})
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9E93B8]">
                              Referred by{' '}
                              <span className="text-[#E9D5FF]">
                                {r.referrerName || r.referrerCode || 'Member'}
                              </span>{' '}
                              · WB Tasks: <span className="font-mono text-white">{done}/{req}</span> ·{' '}
                              {formatRelativeDate(r.createdAt)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                approved
                                  ? 'bg-[#10B981]/20 text-[#34D399]'
                                  : 'bg-[#F59E0B]/20 text-[#FBBF24]'
                              }`}
                            >
                              {approved ? 'Approved' : 'Pending'}
                            </span>
                            <span
                              className={`font-mono font-bold ${
                                approved ? 'text-[#34D399]' : 'text-[#9E93B8]'
                              }`}
                            >
                              +{formatCoins(approved ? r.rewardCoins : state.config.referralBonusCoins)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}

          {section === 'redeem_options' && (
            <div className="space-y-5 animate-fade-up">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold text-[#F6F4FA]">Redeem Options</h1>
                <Button variant="primary" size="sm" onClick={() => setOptModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                  Add Option
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {state.redeemOptions.map((opt) => (
                  <Card key={opt.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex justify-between">
                        <h3 className="font-semibold text-[#F6F4FA]">{opt.name}</h3>
                        <span className={opt.isEnabled ? 'text-xs text-[#34D399]' : 'text-xs text-[#867D9B]'}>
                          {opt.isEnabled ? 'Enabled' : 'Hidden'}
                        </span>
                      </div>
                      <p className="text-xs text-[#B4ABCA] mt-1">{opt.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs">
                      <span className="font-mono text-[#F0D27D]">
                        Min {formatCoins(opt.minCoins)} ({formatInr(coinsToInr(opt.minCoins, state.config.coinsPerInr))})
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleRedeemOption(opt.id, !opt.isEnabled)}
                          className="min-h-[32px] px-3 rounded-lg bg-[#23163A] cursor-pointer"
                        >
                          {opt.isEnabled ? 'Disable' : 'Enable'}
                        </button>
                        {opt.providerType === 'custom' && (
                          <button
                            type="button"
                            onClick={() => onDeleteRedeemOption(opt.id)}
                            className="min-h-[32px] px-2 rounded-lg text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {section === 'payouts' && (
            <div className="space-y-5 animate-fade-up">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-[#F6F4FA]">
                    Live Payout Requests ({state.redemptionRequests.length})
                  </h1>
                  <p className="text-xs text-[#B4ABCA] mt-0.5">
                    Real-time withdrawals with exact time &amp; seconds, amount, redeem option, and UPI ID / Gmail.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                  <span>Live Sync · {pendingPayoutCount} Pending</span>
                </span>
              </div>

              {state.redemptionRequests.length === 0 ? (
                <EmptyState
                  title="No payout requests yet"
                  description="Requests submitted in the Redeem Center appear here live with exact seconds."
                />
              ) : (
                <div className="space-y-3">
                  {state.redemptionRequests.map((req) => (
                    <div
                      key={req.id}
                      className={`rounded-2xl p-4 sm:p-5 purple-card-surface space-y-3 border ${
                        req.status === 'pending'
                          ? 'border-[#F5B727]/45'
                          : req.status === 'approved'
                            ? 'border-[#34D399]/35'
                            : 'border-[#F87171]/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-white truncate">
                              {req.userName || 'Member'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                req.status === 'pending'
                                  ? 'bg-[#3A280A] text-[#FFE066]'
                                  : req.status === 'approved'
                                    ? 'bg-[#133229] text-[#34D399]'
                                    : 'bg-[#3A161F] text-[#FCA5A5]'
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                          {req.userEmail && (
                            <div className="text-xs text-[#B4ABCA] mt-0.5 truncate">
                              Account: {req.userEmail}
                            </div>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-xl font-bold text-[#FFE066]">
                            {formatInr(req.amountInr)}
                          </div>
                          <div className="font-mono tabular-nums text-[11px] text-[#C4A8FF]">
                            {formatCoins(req.coinsDebited)} coins
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl bg-[#0D061C] border border-white/10 p-3 space-y-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E82AA]">
                            Redeem Option &amp; Payout Details
                          </div>
                          <div className="font-bold text-[#F8F6FC]">{req.optionName}</div>
                          {req.payoutName && (
                            <div className="text-[#E4DDF5] truncate">Name: {req.payoutName}</div>
                          )}
                          {req.payoutEmail && req.payoutEmail !== req.recipient && (
                            <div className="text-[#C3B8DE] truncate">Gmail: {req.payoutEmail}</div>
                          )}
                          {req.payoutUpi && req.payoutUpi !== req.recipient && (
                            <div className="font-mono text-[#34D399] truncate">UPI: {req.payoutUpi}</div>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="font-mono text-[#FFE066] break-all">
                              {req.recipient}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyValue(req.id, req.recipient)}
                              className="min-h-[30px] px-2.5 rounded-lg bg-[#23163A] border border-purple-300/30 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {copiedId === req.id ? (
                                <Check className="h-3 w-3 text-[#34D399]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedId === req.id ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#0D061C] border border-white/10 p-3 space-y-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E82AA]">
                            Requested Time (Exact Seconds)
                          </div>
                          <div className="font-mono tabular-nums text-[#F8F6FC] flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
                            <span>{formatDateTimeWithSeconds(req.createdAt) || '—'}</span>
                          </div>
                          <div className="font-mono tabular-nums text-[11px] text-[#34D399]">
                            {formatElapsedSince(req.createdAt, liveNowMs)}
                            {req.reviewedAt ? ` · Reviewed ${formatTimeShort(req.reviewedAt)}` : ''}
                          </div>
                        </div>
                      </div>

                      {req.status === 'pending' && (
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onPayoutDecision(req.id, 'rejected', 'Refunded by admin')}
                            className="min-h-[40px] px-4 rounded-xl bg-[#3A161F] border border-[#F87171]/35 text-[#FCA5A5] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <XCircle className="h-4 w-4" />
                            <span>Reject &amp; Refund</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPayoutDecision(req.id, 'approved', 'Approved by admin')}
                            className="min-h-[40px] px-4 rounded-xl bg-[#133229] border border-[#34D399]/45 text-[#34D399] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Check className="h-4 w-4" />
                            <span>Approve Paid</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'users' && (
            <div className="space-y-4 animate-fade-up">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold text-white">Members ({state.allUsers.length})</h1>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                  <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
                  {state.allUsers.filter((u) => isUserOnlineNow(u)).length} Online Now
                </span>
              </div>
              <div className="rounded-2xl luxury-surface overflow-x-auto">
                <table className="w-full text-left min-w-[740px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-[#8E82AA]">
                      <th className="py-3 px-5">Member</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Referral</th>
                      <th className="py-3 px-4 text-right">Available</th>
                      <th className="py-3 px-4 text-right">Earned</th>
                      <th className="py-3 px-5 text-right">Notify</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {state.allUsers.map((u) => {
                      const online = isUserOnlineNow(u);
                      return (
                        <tr key={u.uid} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-5">
                            <div className="font-semibold text-white">{u.displayName}</div>
                            <div className="text-xs text-[#8E82AA]">{u.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  online ? 'bg-[#34D399] animate-pulse' : 'bg-[#6B6280]'
                                }`}
                              />
                              <span className={online ? 'text-[#34D399]' : 'text-[#8E82AA]'}>
                                {online
                                  ? 'Online'
                                  : u.lastActiveAt
                                    ? formatRelativeDate(u.lastActiveAt)
                                    : 'Offline'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-mono text-xs text-[#C4A8FF]">{u.referralCode}</div>
                            {u.referredByCode && (
                              <div className="text-[10px] text-[#8E82AA]">
                                By: {u.referredByCode}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[#FFE066]">
                            {formatCoins(u.availableCoins)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[#34D399]">
                            {formatCoins(u.lifetimeEarnedCoins)}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setNotifyTargetUid(u.uid);
                                setSection('notifications');
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#2B145B] border border-purple-300/35 text-xs text-[#FFE066] inline-flex items-center gap-1 cursor-pointer hover:bg-[#4C1D95]"
                            >
                              <Bell className="h-3 w-3" /> Send
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Create / Edit Task Modal */}
      <Dialog
        open={Boolean(taskModalCategory)}
        onClose={() => setTaskModalCategory(null)}
        title={`${editingTaskId ? 'Edit' : 'Create'} ${taskModalCategory?.toUpperCase()} Task`}
        subtitle="Default reward is 0.20 coins — adjust to any fractional value"
      >
        <form onSubmit={submitTaskForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#B4ABCA] mb-1">Task Title</label>
              <input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#B4ABCA] mb-1">Reward Coins</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={taskReward}
                onChange={(e) => setTaskReward(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
                required
              />
            </div>
          </div>

          {taskModalCategory === 'app' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#B4ABCA] mb-1">App Category</label>
                <select
                  value={taskAppSubType}
                  onChange={(e) => setTaskAppSubType(e.target.value as AppTaskSubType)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
                >
                  {APP_SUBTYPES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#B4ABCA] mb-1">App Name</label>
                <input
                  value={taskAppName}
                  onChange={(e) => setTaskAppName(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#B4ABCA] mb-1">Download / Start Link</label>
                <input
                  value={taskDownloadUrl}
                  onChange={(e) => setTaskDownloadUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Description</label>
            <textarea
              rows={2}
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Instructions & Rules</label>
            <textarea
              rows={2}
              value={taskInstructions}
              onChange={(e) => setTaskInstructions(e.target.value)}
              placeholder="Step-by-step instructions..."
              className="w-full p-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">
              {taskModalCategory === 'copy' ? 'Copyable Number / Text' : 'Default Copyable Combo (Optional)'}
            </label>
            <input
              value={taskCopyText}
              onChange={(e) => setTaskCopyText(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Demo Image / Video (Upload or URL)</label>
            <div className="flex gap-2">
              <input
                value={taskMediaUrl}
                onChange={(e) => {
                  setTaskMediaUrl(e.target.value);
                  if (e.target.value) setTaskMediaType('image');
                }}
                placeholder="https://... or upload file"
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-xs text-[#F6F4FA]"
              />
              <label className="min-h-[42px] px-3 rounded-xl bg-[#23163A] hairline-border text-xs font-medium text-[#F0D27D] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingMedia ? 'Uploading…' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleMediaFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-sm">
            {(taskModalCategory === 'wb' || taskModalCategory === 'tg') && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taskMobileReq}
                  onChange={(e) => setTaskMobileReq(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Mobile number required</span>
              </label>
            )}
            {taskModalCategory === 'app' && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taskProofReq}
                  onChange={(e) => setTaskProofReq(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Require proof text</span>
              </label>
            )}
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={savingTask}>
            {editingTaskId ? 'Save Changes' : 'Publish Task Live'}
          </Button>
        </form>
      </Dialog>

      {/* Live Send Message / Rules / Copyable Combo Modal */}
      <Dialog
        open={Boolean(activeSub)}
        onClose={() => setActiveSub(null)}
        title={activeSub ? `Live Message · ${activeSub.userName}` : 'Message'}
        subtitle={activeSub ? `${activeSub.taskTitle} (${activeSub.okayClicked ? 'Okay clicked' : 'Waiting for Okay'})` : undefined}
      >
        <form onSubmit={handleSendLiveMsg} className="space-y-4">
          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Live Message to User Screen</label>
            <textarea
              rows={3}
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Send instant instructions to this user..."
              className="w-full p-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Rules (Shown clearly on user screen)</label>
            <textarea
              rows={2}
              value={msgRules}
              onChange={(e) => setMsgRules(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Copyable Text / Combo</label>
            <input
              value={msgCopy}
              onChange={(e) => setMsgCopy(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
            />
          </div>
          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={msgLoading}>
            Send Live Update
          </Button>
        </form>
      </Dialog>

      {/* New Promo Code Modal */}
      <Dialog
        open={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        title="Create Promo Code"
      >
        <form onSubmit={handleCreatePromo} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#B4ABCA] mb-1">Code</label>
              <input
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="MINIX20"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#B4ABCA] mb-1">Reward Coins</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={promoReward}
                onChange={(e) => setPromoReward(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#B4ABCA] mb-1">Usage Limit</label>
              <input
                type="number"
                min="1"
                value={promoLimit}
                onChange={(e) => setPromoLimit(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#B4ABCA] mb-1">Expiry Date (Optional)</label>
              <input
                type="date"
                value={promoExpiry}
                onChange={(e) => setPromoExpiry(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#B4ABCA] mb-1">Telegram Channel Link</label>
            <input
              value={promoTgLink}
              onChange={(e) => setPromoTgLink(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            />
          </div>
          <Button type="submit" variant="primary" size="lg" fullWidth>
            Publish Promo Code
          </Button>
        </form>
      </Dialog>

      {/* Redeem Option Modal */}
      <Dialog open={optModalOpen} onClose={() => setOptModalOpen(false)} title="Add Redeem Option">
        <form onSubmit={handleCreateRedeemOpt} className="space-y-4">
          <input
            value={optName}
            onChange={(e) => setOptName(e.target.value)}
            placeholder="Option Name (e.g., Google Play Gift Card)"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
          />
          <input
            value={optShort}
            onChange={(e) => setOptShort(e.target.value)}
            placeholder="Short Label (e.g., Google Play)"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={optField}
              onChange={(e) => setOptField(e.target.value as RedeemFieldType)}
              className="min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            >
              <option value="email">Email</option>
              <option value="upi">UPI ID</option>
              <option value="phone">Phone</option>
            </select>
            <input
              type="number"
              min="1"
              value={optMinCoins}
              onChange={(e) => setOptMinCoins(e.target.value)}
              placeholder="Min Coins"
              className="min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
            />
          </div>
          <textarea
            rows={2}
            value={optDesc}
            onChange={(e) => setOptDesc(e.target.value)}
            placeholder="Description"
            className="w-full p-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
          />
          <Button type="submit" variant="primary" size="lg" fullWidth>
            Save Option
          </Button>
        </form>
      </Dialog>

      {previewProofUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewProofUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 p-4 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={() => setPreviewProofUrl(null)}
            aria-label="Close proof screenshot"
            className="fixed top-5 right-5 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={previewProofUrl}
            alt="User proof screenshot"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] object-contain rounded-xl border border-white/15"
          />
        </div>
      )}
    </div>
  );
};
