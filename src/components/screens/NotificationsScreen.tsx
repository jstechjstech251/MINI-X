import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellOff,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Coins,
  Gift,
  Shield,
  Smartphone,
} from 'lucide-react';
import { APP_ASSETS } from '../../constants/assets';
import { formatRelativeDate, formatTimeShort } from '../../services/currency';
import {
  checkNotificationPermissionAsync,
  enableMobileNotifications,
  getNotificationPermission,
  showLocalMobileNotification,
  type NotificationPermState,
} from '../../services/pushNotificationService';
import type { AppNotification } from '../../types/models';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/StateViews';

interface NotificationsScreenProps {
  notifications: AppNotification[];
  userUid: string;
  userEmail: string;
  isAdmin: boolean;
  onBack: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
  onNotify?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const TABS: Array<{ id: 'all' | AppNotification['category']; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'payouts', label: 'Payouts' },
  { id: 'account', label: 'Account' },
];

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  notifications,
  userUid,
  userEmail,
  isAdmin,
  onBack,
  onMarkAllRead,
  onMarkOneRead,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'all' | AppNotification['category']>('all');
  const [permState, setPermState] = useState<NotificationPermState>(() => getNotificationPermission());
  const [enabling, setEnabling] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void checkNotificationPermissionAsync().then(setPermState);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filtered = useMemo(
    () =>
      filter === 'all'
        ? notifications
        : notifications.filter((n) => n.category === filter),
    [notifications, filter],
  );

  const handleEnableMobile = async () => {
    setEnabling(true);
    try {
      const res = await enableMobileNotifications({
        uid: userUid,
        email: userEmail,
        isAdmin,
      });
      setPermState(res.permission);
      onNotify?.(res.message, res.permission === 'granted' ? 'success' : 'error');
      if (res.permission === 'granted') {
        await showLocalMobileNotification({
          title: 'MINI X Alerts Activated!',
          body: 'Ab aapko WB/TG task start aur ending reminders seedhe mobile par milenge.',
          tag: 'minix-welcome-alert',
        });
      }
    } finally {
      setEnabling(false);
    }
  };

  const handleTestAlert = async () => {
    const ok = await showLocalMobileNotification({
      title: 'MINI X Test Notification',
      body: 'Mobile screen alerts perfectly kaam kar rahe hain!',
      tag: 'minix-test',
    });
    if (ok) {
      onNotify?.('Test notification mobile screen par bhej di gayi hai!', 'success');
    } else {
      onNotify?.('Please allow notification permission first.', 'error');
    }
  };

  const iconFor = (category: AppNotification['category']) => {
    if (category === 'rewards') return <Coins className="h-4 w-4 text-[#FFE066]" />;
    if (category === 'payouts') return <Gift className="h-4 w-4 text-[#C4A8FF]" />;
    return <Shield className="h-4 w-4 text-[#34D399]" />;
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="min-h-[42px] min-w-[42px] rounded-full bg-[#1B1038]/90 border border-purple-400/25 flex items-center justify-center text-[#E8DFFF] hover:border-purple-300/60 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white truncate">Notifications</h1>
            <p className="text-xs text-[#C3B8DE]">
              {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onMarkAllRead}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Mark Read
          </Button>
        )}
      </div>

      {/* Mobile Screen Push Alerts Card */}
      <div className="rounded-3xl p-4 sm:p-5 purple-card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${
              permState === 'granted'
                ? 'bg-[#0C3526] border border-emerald-400/40 text-[#34D399]'
                : 'gold-gradient-bg text-[#1A0D02]'
            }`}
          >
            {permState === 'granted' ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <Smartphone className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white">
              {permState === 'granted' ? 'Mobile Screen Alerts Active' : 'Enable Mobile Screen Alerts'}
            </div>
            <p className="text-xs text-[#C3B8DE] mt-0.5 leading-relaxed">
              {permState === 'granted'
                ? 'WB/TG task open & last-minute reminders aapke mobile screen par aayenge.'
                : permState === 'denied'
                  ? 'Notification blocked hai. Chrome Settings → Site Settings → Notifications me Allow karein.'
                  : 'WB & TG task start aur close hone ke automatic alert mobile screen par paayein.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {permState === 'granted' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleTestAlert}
              leftIcon={<BellRing className="h-4 w-4" />}
            >
              Test Alert
            </Button>
          ) : permState !== 'unsupported' ? (
            <Button
              variant="primary"
              size="sm"
              isLoading={enabling}
              onClick={handleEnableMobile}
              leftIcon={<BellRing className="h-4 w-4" />}
            >
              Enable Alerts
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar" role="tablist">
        {TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                active
                  ? 'bg-[#351A6E] text-[#FFE066] border-[#F5B727]'
                  : 'bg-[#170C30] text-[#C3B8DE] border-purple-400/20 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BellOff className="h-5 w-5" />}
          title="No notifications yet"
          description="Automatic WB/TG reminders, reward credits, and payout updates will appear here in real time."
        />
      ) : (
        <div className="rounded-3xl purple-card-surface divide-y divide-purple-400/15 overflow-hidden">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onMarkOneRead(item.id)}
              className={`w-full text-left flex items-start gap-3.5 px-4 sm:px-5 py-4 transition-colors cursor-pointer ${
                item.isRead ? 'hover:bg-white/[0.02]' : 'bg-[#2B145B]/55 hover:bg-[#351A6E]/65'
              }`}
            >
              <div className="h-10 w-10 rounded-xl bg-[#140A2B] border border-[#F5B727]/35 flex items-center justify-center shrink-0 mt-0.5 overflow-hidden">
                <img
                  src={APP_ASSETS.appIcon}
                  alt="MINI X"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white truncate">
                    {item.title}
                  </span>
                  {!item.isRead && (
                    <span className="text-[11px] font-bold text-[#FFE066] shrink-0">New</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#C3B8DE] leading-relaxed">{item.message}</p>
                {item.imageUrl && !brokenImages[item.id] && (
                  <div className="mt-2.5 rounded-xl overflow-hidden border border-white/10 bg-[#0D061C] max-w-sm">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full max-h-48 object-cover"
                    />
                  </div>
                )}
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#8E82AA]">
                  {iconFor(item.category)}
                  <span>
                    {formatRelativeDate(item.createdAt)} · {formatTimeShort(item.createdAt)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
