import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Clock,
  ImagePlus,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { DEFAULT_AUTO_NOTIFY_CONFIG } from '../../data/seedConfig';
import { formatRelativeDate, formatTimeShort } from '../../services/currency';
import { compressImageToDataUrl } from '../../services/mediaService';
import {
  checkNotificationPermissionAsync,
  enableMobileNotifications,
  fetchServerPushStatus,
  getNotificationPermission,
  getPushProviderStatus,
  showLocalMobileNotification,
  type NotificationPermState,
  type ServerPushStatus,
} from '../../services/pushNotificationService';
import type { AdminSectionId, AutoNotifyConfig, MiniXState } from '../../types/models';
import { Button } from '../ui/Button';

interface QuickTemplate {
  id: string;
  label: string;
  category: 'rewards' | 'payouts' | 'account';
  title: string;
  message: string;
}

const NORMAL_TEMPLATES: QuickTemplate[] = [
  {
    id: 'wb_open',
    label: 'WB Task Open',
    category: 'rewards',
    title: 'WB Task Live Open Hai!',
    message: 'WB Task abhi open ho chuka hai (5–7 PM IST). Jaldi start karein aur coins kamayein!',
  },
  {
    id: 'tg_open',
    label: 'TG Task Open',
    category: 'rewards',
    title: 'TG Task Live Open Hai!',
    message: 'TG Task ab live hai. Apna task start karein aur admin approval ke saath reward paayein.',
  },
  {
    id: 'sunday_open',
    label: 'Sunday All Day',
    category: 'rewards',
    title: 'Sunday Special — Full Day Open!',
    message: 'Aaj Sunday hai! WB aur TG tasks poore din open rahenge. Aaj zyada se zyada coins earn karein.',
  },
  {
    id: 'daily_bonus',
    label: 'Daily Bonus',
    category: 'rewards',
    title: 'Daily Bonus Claim Karein',
    message: 'Aaj ka Daily Bonus abhi claim karna na bhulein! Roz check-in karke apna streak badhayein.',
  },
  {
    id: 'task_approved',
    label: 'Task Approved',
    category: 'rewards',
    title: 'Task Approved — Coins Credited',
    message: 'Aapka task verify ho gaya hai aur reward coins aapke wallet me credit kar diye gaye hain.',
  },
  {
    id: 'payout_update',
    label: 'Payout Update',
    category: 'payouts',
    title: 'Withdrawal Status Update',
    message: 'Aapki withdrawal request process ho rahi hai. Payment jaldi aapke account me bhej diya jayega.',
  },
  {
    id: 'promo_drop',
    label: 'Promo Code Drop',
    category: 'rewards',
    title: 'Naya Promo Code Live!',
    message: 'Official Telegram channel par naya Promo Code aaya hai. Jaldi claim karein — limit limited hai!',
  },
  {
    id: 'new_task',
    label: 'New Task Added',
    category: 'rewards',
    title: 'Naya Task Add Hua Hai',
    message: 'Tasks Center me naya Copy / App Task publish hua hai. Abhi complete karke extra coins kamayein.',
  },
  {
    id: 'refer_earn',
    label: 'Refer & Earn',
    category: 'account',
    title: 'Doston Ko Invite Karein',
    message: 'Apna referral code doston ke saath share karein aur har verified invite par bonus coins paayein.',
  },
  {
    id: 'welcome_msg',
    label: 'Welcome / Update',
    category: 'account',
    title: 'Welcome to MINI X!',
    message: 'MINI X me aapka swagat hai! Daily tasks complete karein aur UPI ya Gift Card se redeem karein.',
  },
];

interface AdminNotificationsSectionProps {
  state: MiniXState;
  preselectedUid?: string | null;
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
  onJumpSection: (section: AdminSectionId) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AdminNotificationsSection: React.FC<AdminNotificationsSectionProps> = ({
  state,
  preselectedUid,
  onSendNotification,
  onSaveAutoNotify,
  onMarkAdminAlertRead,
  onMarkAllAdminAlertsRead,
  onJumpSection,
  onNotify,
}) => {
  const [targetMode, setTargetMode] = useState<'all' | 'single'>(preselectedUid ? 'single' : 'all');
  const [selectedUid, setSelectedUid] = useState<string>(preselectedUid || '');
  const [category, setCategory] = useState<'rewards' | 'payouts' | 'account'>('rewards');
  const [title, setTitle] = useState(NORMAL_TEMPLATES[0].title);
  const [message, setMessage] = useState(NORMAL_TEMPLATES[0].message);
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [previewImgErr, setPreviewImgErr] = useState(false);
  const [sending, setSending] = useState(false);

  // Automatic Alerts State
  const initialAuto = { ...DEFAULT_AUTO_NOTIFY_CONFIG, ...(state.taskSettings.autoNotify ?? {}) };
  const [autoCfg, setAutoCfg] = useState<AutoNotifyConfig>(initialAuto);
  const [savingAuto, setSavingAuto] = useState(false);

  // Mobile Push Status
  const [permState, setPermState] = useState<NotificationPermState>(() => getNotificationPermission());
  const [enablingPush, setEnablingPush] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerPushStatus | null>(null);
  const providerStatus = getPushProviderStatus();

  useEffect(() => {
    void fetchServerPushStatus().then(setServerStatus);
    void checkNotificationPermissionAsync().then(setPermState);
  }, []);

  useEffect(() => {
    if (preselectedUid) {
      setTargetMode('single');
      setSelectedUid(preselectedUid);
    }
  }, [preselectedUid]);

  useEffect(() => {
    if (state.taskSettings.autoNotify) {
      setAutoCfg({ ...DEFAULT_AUTO_NOTIFY_CONFIG, ...state.taskSettings.autoNotify });
    }
  }, [state.taskSettings.autoNotify]);

  const applyTemplate = (tpl: QuickTemplate) => {
    setTitle(tpl.title);
    setMessage(tpl.message);
    setCategory(tpl.category);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please select a valid image file (PNG/JPG/WebP).', 'error');
      return;
    }
    setUploadingImg(true);
    setPreviewImgErr(false);
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxDim: 720,
        quality: 0.6,
        maxChars: 160_000,
      });
      setImageUrl(compressed);
      onNotify('Notification image attached! (Free direct save)', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const recipientIds =
      targetMode === 'all'
        ? state.allUsers.map((u) => u.uid)
        : selectedUid
          ? [selectedUid]
          : [];

    if (recipientIds.length === 0) {
      onNotify('Select at least one member to notify.', 'error');
      return;
    }
    if (!title.trim() || !message.trim()) {
      onNotify('Enter both title and message.', 'error');
      return;
    }

    setSending(true);
    try {
      const cleanImg = imageUrl.trim();
      const count = await onSendNotification({
        recipientIds,
        title: title.trim(),
        message: message.trim(),
        imageUrl: cleanImg || undefined,
        category,
      });
      onNotify(`Notification sent to ${count} member${count === 1 ? '' : 's'}!`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send notification.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSaveAuto = async () => {
    setSavingAuto(true);
    try {
      const safeMins = Math.min(120, Math.max(1, Math.floor(Number(autoCfg.endingMinutesBefore) || 15)));
      await onSaveAutoNotify({ ...autoCfg, endingMinutesBefore: safeMins });
      onNotify('Automatic alert settings saved!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save auto settings.', 'error');
    } finally {
      setSavingAuto(false);
    }
  };

  const handleEnableAdminMobile = async () => {
    setEnablingPush(true);
    try {
      const res = await enableMobileNotifications({
        uid: state.user.uid,
        email: state.user.email,
        isAdmin: true,
      });
      setPermState(res.permission);
      onNotify(res.message, res.permission === 'granted' ? 'success' : 'error');
      if (res.permission === 'granted') {
        await showLocalMobileNotification({
          title: 'Admin Mobile Alerts ON!',
          body: 'Jab koi user WB/TG task start karega ya number confirm karega, turant alert aayega.',
          tag: 'minix-admin-ready',
        });
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const handleTestAdminMobile = async () => {
    const ok = await showLocalMobileNotification({
      title: 'WB Task Started (Test Alert)',
      body: 'Rahul confirmed WB task · Mobile: 9876543210. Send code now!',
      tag: 'minix-admin-test',
      imageUrl: imageUrl.trim() || undefined,
    });
    onNotify(
      ok
        ? 'Test alert MINI X logo ke saath notification bar me bhej di gayi hai!'
        : providerStatus.nativeApp
          ? 'Pehle Enable Mobile Alerts allow karein (ya latest GitHub Actions APK install karein).'
          : 'Pehle Enable Mobile Alerts click karein.',
      ok ? 'success' : 'error',
    );
  };

  const selectedMember = state.allUsers.find((u) => u.uid === selectedUid);
  const unreadAlerts = state.adminAlerts.filter((a) => !a.isRead);

  const jumpForCategory = (cat: string): AdminSectionId => {
    if (cat === 'wb') return 'wb_tasks';
    if (cat === 'tg') return 'tg_tasks';
    if (cat === 'payout') return 'payouts';
    return 'pending_approvals';
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Notifications & Auto Alerts</h1>
        <p className="text-xs sm:text-sm text-[#C3B8DE] mt-0.5">
          Automatic WB/TG window alerts, instant admin task alerts, mobile push setup, and user broadcasts.
        </p>
      </div>

      {/* 1. Mobile Push Alerts + Automatic Task Window Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-3xl p-5 purple-card-surface space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl gold-gradient-bg flex items-center justify-center text-[#1A0D02] shrink-0">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Admin Mobile Notifications</h2>
                <p className="text-[11px] text-[#C3B8DE]">
                  User task start / mobile confirm alerts directly on your phone.
                </p>
              </div>
            </div>
            {permState === 'granted' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#34D399]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Active
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button
              variant={permState === 'granted' ? 'secondary' : 'primary'}
              size="sm"
              isLoading={enablingPush}
              onClick={handleEnableAdminMobile}
              leftIcon={<BellRing className="h-4 w-4" />}
            >
              {permState === 'granted' ? 'Re-Sync This Phone' : 'Enable Mobile Alerts'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleTestAdminMobile}
              leftIcon={<Zap className="h-4 w-4" />}
            >
              Send Test Alert
            </Button>
          </div>

          <div className="rounded-2xl p-3.5 bg-[#0E0720] border border-purple-400/20 space-y-2 text-[11px] text-[#C3B8DE] leading-relaxed">
            <div className="font-bold text-[#FFE066]">
              Mobile Alerts Status (MINI X Logo & Sound)
            </div>
            <p>
              {providerStatus.nativeApp
                ? 'APK native notifications enabled! App open ya background (dusre app use karte time) me user ke WB/TG task start aur automatic alerts phone par sound + MINI X logo ke saath aayenge.'
                : 'Browser / installed app open ya background me native mobile alerts turant kaam kar rahe hain (MINI X crown logo ke saath).'}
            </p>
            <p className="text-[#B7ACD4]">
              <strong>100% force-closed app push</strong> ke liye OneSignal me Firebase credentials connect karke <code className="text-[#FFE066]">VITE_ONESIGNAL_APP_ID</code> aur <code className="text-[#FFE066]">ONESIGNAL_REST_API_KEY</code> Secrets me set karein.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-[10px] font-mono">
              <span className={providerStatus.nativeApp ? 'text-[#34D399]' : 'text-[#C4A8FF]'}>
                Mode: {providerStatus.nativeApp ? 'Android APK Native' : 'Web / PWA'}
              </span>
              <span className={permState === 'granted' ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                Permission: {permState === 'granted' ? 'Allowed' : permState}
              </span>
              <span className={serverStatus?.ready ? 'text-[#34D399]' : 'text-[#8E82AA]'}>
                Closed-App Push: {serverStatus?.ready ? 'Ready' : 'Optional'}
              </span>
            </div>
          </div>
        </div>

        {/* Automatic WB / TG Window Notifications Config */}
        <div className="lg:col-span-6 rounded-3xl p-5 purple-card-surface space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-[#2B145B] border border-purple-300/35 flex items-center justify-center text-[#FFE066] shrink-0">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Automatic Task Messages</h2>
                <p className="text-[11px] text-[#C3B8DE]">
                  Har din start hone aur band hone se pehle automatic alert.
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" isLoading={savingAuto} onClick={handleSaveAuto}>
              Save
            </Button>
          </div>

          <div className="space-y-2.5 text-sm">
            <label className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-[#0E0720] border border-white/10 cursor-pointer">
              <div>
                <div className="font-semibold text-white text-xs sm:text-sm">Auto WB Task Open Alert</div>
                <div className="text-[11px] text-[#8E82AA]">WB window start hote hi sab users ko message</div>
              </div>
              <input
                type="checkbox"
                checked={autoCfg.autoWbOpen}
                onChange={(e) => setAutoCfg({ ...autoCfg, autoWbOpen: e.target.checked })}
                className="h-4 w-4 accent-[#F5B727]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-[#0E0720] border border-white/10 cursor-pointer">
              <div>
                <div className="font-semibold text-white text-xs sm:text-sm">Auto TG Task Open Alert</div>
                <div className="text-[11px] text-[#8E82AA]">TG window start hote hi sab users ko message</div>
              </div>
              <input
                type="checkbox"
                checked={autoCfg.autoTgOpen}
                onChange={(e) => setAutoCfg({ ...autoCfg, autoTgOpen: e.target.checked })}
                className="h-4 w-4 accent-[#F5B727]"
              />
            </label>

            <div className="rounded-xl px-3.5 py-2.5 bg-[#0E0720] border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-[180px]">
                <input
                  type="checkbox"
                  checked={autoCfg.autoEndingReminder}
                  onChange={(e) => setAutoCfg({ ...autoCfg, autoEndingReminder: e.target.checked })}
                  className="h-4 w-4 accent-[#F5B727]"
                />
                <div>
                  <div className="font-semibold text-white text-xs sm:text-sm">Ending Soon Reminder</div>
                  <div className="text-[11px] text-[#8E82AA]">Task band hone se pehle alert bhejein</div>
                </div>
              </label>
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={autoCfg.endingMinutesBefore}
                  onChange={(e) =>
                    setAutoCfg({ ...autoCfg, endingMinutesBefore: Number(e.target.value) })
                  }
                  className="w-16 min-h-[34px] px-2 rounded-lg bg-[#1A0E33] border border-purple-400/30 font-mono text-center text-[#FFE066]"
                />
                <span className="text-[#C3B8DE]">min before</span>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-[#0E0720] border border-white/10 cursor-pointer">
              <div>
                <div className="font-semibold text-white text-xs sm:text-sm">Admin Instant Task Alerts</div>
                <div className="text-[11px] text-[#8E82AA]">User task start / mobile confirm kare to phone par alert</div>
              </div>
              <input
                type="checkbox"
                checked={autoCfg.adminTaskAlerts}
                onChange={(e) => setAutoCfg({ ...autoCfg, adminTaskAlerts: e.target.checked })}
                className="h-4 w-4 accent-[#F5B727]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 2. Live Admin Task Alerts Inbox */}
      <section className="rounded-3xl p-5 purple-card-surface space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#FFE066]" />
            <h2 className="text-base font-bold text-white">
              Live Admin Alerts Inbox ({unreadAlerts.length} New)
            </h2>
          </div>
          {unreadAlerts.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onMarkAllAdminAlertsRead}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              Mark All Read
            </Button>
          )}
        </div>

        {state.adminAlerts.length === 0 ? (
          <p className="text-xs text-[#8E82AA] py-3">
            Jab koi user WB/TG task start karega, mobile number confirm karega, ya payout request daalega, uska instant alert yahan aur aapke phone par aayega.
          </p>
        ) : (
          <div className="divide-y divide-purple-400/15 max-h-72 overflow-y-auto pr-1">
            {state.adminAlerts.slice(0, 20).map((alert) => (
              <div
                key={alert.id}
                className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  alert.isRead ? 'opacity-70' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!alert.isRead && (
                      <span className="h-2 w-2 rounded-full bg-[#FFE066] shrink-0" />
                    )}
                    <span className="text-sm font-bold text-white truncate">{alert.title}</span>
                  </div>
                  <p className="text-xs text-[#C3B8DE] mt-0.5">{alert.message}</p>
                  <div className="text-[10px] text-[#8E82AA] mt-0.5">
                    {formatRelativeDate(alert.createdAt)} · {formatTimeShort(alert.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void onMarkAdminAlertRead(alert.id);
                      onJumpSection(jumpForCategory(alert.category));
                    }}
                    className="min-h-[32px] px-3 rounded-lg bg-[#2B145B] border border-purple-300/35 text-xs font-semibold text-[#FFE066] cursor-pointer hover:bg-[#4C1D95]"
                  >
                    Open Queue
                  </button>
                  {!alert.isRead && (
                    <button
                      type="button"
                      onClick={() => void onMarkAdminAlertRead(alert.id)}
                      className="min-h-[32px] px-2.5 rounded-lg bg-white/5 text-xs text-[#C3B8DE] cursor-pointer"
                    >
                      Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. 10 Quick Ready Templates */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFE066]">
          <Sparkles className="h-4 w-4" />
          <span>10 Ready Normal Messages (Tap to Fill)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {NORMAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className={`rounded-2xl p-3 text-left border transition-all cursor-pointer ${
                title === tpl.title && message === tpl.message
                  ? 'bg-[#351A6E] border-[#F5B727] text-[#FFE066]'
                  : 'bg-[#170C30]/90 border-purple-400/25 text-white hover:border-purple-300/60'
              }`}
            >
              <div className="text-xs font-bold truncate">{tpl.label}</div>
              <div className="text-[10px] text-[#C3B8DE] line-clamp-2 mt-1 leading-snug">
                {tpl.message}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Manual Broadcast Compose Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-3xl p-5 purple-card-surface space-y-4"
        >
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTargetMode('all')}
              className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                targetMode === 'all'
                  ? 'bg-[#3B1980] border-[#F5B727] text-[#FFE066]'
                  : 'bg-[#0D061C] border-white/10 text-[#C3B8DE]'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>All Users ({state.allUsers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('single')}
              className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                targetMode === 'single'
                  ? 'bg-[#3B1980] border-[#F5B727] text-[#FFE066]'
                  : 'bg-[#0D061C] border-white/10 text-[#C3B8DE]'
              }`}
            >
              <User className="h-4 w-4" />
              <span>Specific User</span>
            </button>
          </div>

          {targetMode === 'single' && (
            <div>
              <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">
                Select Member
              </label>
              <select
                value={selectedUid}
                onChange={(e) => setSelectedUid(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D061C] hairline-border text-sm text-white"
              >
                <option value="">Choose a user…</option>
                {state.allUsers.map((u) => (
                  <option key={u.uid} value={u.uid} className="bg-[#120B24] text-white">
                    {u.displayName} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">Category</label>
            <div className="grid grid-cols-3 gap-2">
              {(['rewards', 'payouts', 'account'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[38px] rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                    category === cat
                      ? 'bg-[#2B145B] border-[#C084FC] text-white'
                      : 'bg-[#0D061C] border-white/10 text-[#8E82AA]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">
              Notification Title
            </label>
            <textarea
              rows={1}
              value={title}
              onChange={(e) => setTitle(e.target.value.replace(/[\r\n]+/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              enterKeyHint="next"
              maxLength={100}
              placeholder="Enter short title"
              className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#0D061C] hairline-border text-sm leading-[20px] font-semibold text-white focus:border-[#F5B727] resize-none overflow-hidden whitespace-nowrap"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">Message</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              maxLength={500}
              placeholder="Write your notification message…"
              className="w-full p-3.5 rounded-xl bg-[#0D061C] hairline-border text-sm text-white focus:border-[#F5B727]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">
              Optional Image (Banner / Screenshot)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={1}
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => {
                  setPreviewImgErr(false);
                  setImageUrl(e.target.value.replace(/[\r\n]+/g, ''));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
                autoComplete="on"
                autoCorrect="on"
                spellCheck={true}
                enterKeyHint="done"
                maxLength={500}
                placeholder="https://... (paste image link or upload)"
                className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0D061C] hairline-border text-xs sm:text-sm leading-[20px] text-white focus:border-[#F5B727] resize-none overflow-hidden whitespace-nowrap"
              />
              <label className="min-h-[44px] px-3.5 rounded-xl bg-[#2B145B] border border-purple-300/35 text-xs font-semibold text-[#FFE066] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#3B1980] whitespace-nowrap shrink-0">
                <ImagePlus className="h-4 w-4" />
                <span>{uploadingImg ? 'Uploading…' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingImg}
                  onChange={(e) => void handleUploadImage(e)}
                />
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  aria-label="Remove notification image"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#2B1218] border border-rose-400/30 text-rose-300 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={sending}
            leftIcon={<Send className="h-4 w-4" />}
          >
            {targetMode === 'all'
              ? `Send to All Users (${state.allUsers.length})`
              : selectedMember
                ? `Send to ${selectedMember.displayName}`
                : 'Send Notification'}
          </Button>
        </form>

        <div className="lg:col-span-5 rounded-3xl p-5 bg-[#120926] border border-purple-400/25 space-y-4 flex flex-col justify-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[#C4A8FF]">
            Live Preview (App Logo & Mobile Shade)
          </div>
          <div className="rounded-2xl p-4 bg-gradient-to-r from-[#281454] to-[#170C32] border border-[#F5B727]/40 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={APP_ASSETS.appIcon}
                  alt="MINI X"
                  className="h-9 w-9 rounded-xl object-cover border border-[#F5B727]/50 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {title || 'Notification Title'}
                  </div>
                  <div className="text-[10px] text-[#B7ACD4]">MINI X · Now</div>
                </div>
              </div>
              <span className="text-[10px] font-semibold uppercase text-[#FFE066] shrink-0">
                {category}
              </span>
            </div>
            <p className="text-xs text-[#C3B8DE] leading-relaxed">
              {message || 'Your message preview will appear here.'}
            </p>
            {imageUrl.trim() && !previewImgErr && (
              <div className="rounded-xl overflow-hidden border border-white/10 bg-[#0D061C]">
                <img
                  src={imageUrl.trim()}
                  alt="Notification banner preview"
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewImgErr(true)}
                  className="w-full max-h-40 object-cover"
                />
              </div>
            )}
          </div>
          <p className="text-[11px] text-[#8E82AA]">
            Notification MINI X crown logo aur optional image ke saath user ke Bell icon aur mobile notification shade me jayega.
          </p>
        </div>
      </div>
    </div>
  );
};
