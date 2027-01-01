import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { Bell, Layers, Users } from 'lucide-react';
import { AdminPanel } from './components/admin/AdminPanel';
import { AuthScreen } from './components/screens/AuthScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { NotificationsScreen } from './components/screens/NotificationsScreen';
import { OnboardingScreen } from './components/screens/OnboardingScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { RedeemScreen } from './components/screens/RedeemScreen';
import { ReferralsScreen } from './components/screens/ReferralsScreen';
import { SplashScreen } from './components/screens/SplashScreen';
import { TasksScreen } from './components/screens/TasksScreen';
import { WalletScreen } from './components/screens/WalletScreen';
import { BottomNav, PRIMARY_TABS } from './components/ui/BottomNav';
import { BrandMark } from './components/ui/BrandMark';
import { Dialog } from './components/ui/Dialog';
import { ExitConfirmDialog } from './components/ui/ExitConfirmDialog';
import { Toast, type ToastMessage } from './components/ui/Toast';
import {
  createInitialMiniXState,
  DEFAULT_AUTO_NOTIFY_CONFIG,
  DEFAULT_REDEEM_OPTIONS,
  DEFAULT_TASK_SETTINGS,
} from './data/seedConfig';
import {
  auth,
  db,
  isAuthorizedAdminEmail,
  testFirestoreConnection,
} from './firebase/config';
import { handleFirestoreError, OperationType } from './firebase/errors';
import { formatCoins } from './services/currency';
import {
  adminDecidePayout,
  adminDecideSubmission,
  adminSendNotification,
  adminSendSubmissionMessage,
  applyReferralCodeTransaction,
  claimDailyBonusTransaction,
  deletePromoDoc,
  deleteRedeemOptionDoc,
  deleteTaskDoc,
  ensureUserDocument,
  initializeAdminDefaults,
  markAdminAlertRead,
  markAllAdminAlertsRead,
  markNotificationRead,
  markSubmissionOkayClicked,
  recordAutoAlertSent,
  redeemPromoCodeTransaction,
  savePromoCodeDoc,
  saveRedeemOptionDoc,
  saveTaskDoc,
  saveTaskSettings,
  submitRedemptionTransaction,
  submitTaskForApproval,
  togglePromoEnabled,
  toggleRedeemOptionDoc,
  toggleTaskActive,
  updateUserDisplayName,
  updateUserPayoutDetails,
  updateUserPreference,
  updateUserPresence,
} from './services/firestoreService';
import {
  adminDecideLiveSession,
  adminSendLiveCode,
  adminSendLiveNumberAndMsg,
  createLiveSession,
  userSubmitAfterCode,
  userSubmitFinal,
} from './services/liveSessionService';
import {
  initOptionalOneSignalIfPermitted,
  registerPushServiceWorker,
  sendOneSignalPushFromAdmin,
  showLocalMobileNotification,
} from './services/pushNotificationService';
import {
  clearActiveRouteState,
  exitNativeApp,
  restoreActiveRouteState,
  saveActiveRouteState,
  subscribeNativeBackButton,
} from './services/nativeAppService';
import { getScheduleAlertState } from './services/schedule';
import type {
  AdminAlert,
  AppMode,
  AppNotification,
  AutoNotifyConfig,
  LedgerEntry,
  LiveSession,
  MiniXState,
  PromoCode,
  PromoRedemption,
  RedeemOption,
  RedemptionRequest,
  ReferralRecord,
  RewardTask,
  TaskSettingsDoc,
  TaskSubmission,
  UserProfile,
  UserScreenId,
  WalletSummary,
} from './types/models';

const SCREEN_DIRECTORY: Array<{ id: UserScreenId; label: string; group: string }> = [
  { id: 'home', label: 'Home Dashboard', group: 'Primary' },
  { id: 'tasks', label: 'Tasks Center', group: 'Primary' },
  { id: 'wallet', label: 'Wallet & Ledger', group: 'Primary' },
  { id: 'redeem', label: 'Redeem Center', group: 'Primary' },
  { id: 'referrals', label: 'Referrals & Invites', group: 'Secondary' },
  { id: 'notifications', label: 'Notifications', group: 'Secondary' },
  { id: 'profile', label: 'Profile & Settings', group: 'Primary' },
];

export default function App() {
  const [state, setState] = useState<MiniXState>(() => createInitialMiniXState());
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [firebaseEmail, setFirebaseEmail] = useState<string | null>(null);
  const [appMode, setAppMode] = useState<AppMode>('user');
  const [screen, setScreen] = useState<UserScreenId>('splash');
  const [previousScreen, setPreviousScreen] = useState<UserScreenId>('home');
  const [pendingTaskHub, setPendingTaskHub] = useState<'wb' | 'tg' | 'app' | 'promo' | null>(null);
  const [screenIndexOpen, setScreenIndexOpen] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [hideMobileHeader, setHideMobileHeader] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const userNotifInitRef = useRef(false);
  const seenUserNotifIdsRef = useRef<Set<string>>(new Set());
  const adminAlertInitRef = useRef(false);
  const seenAdminAlertIdsRef = useRef<Set<string>>(new Set());
  const autoAlertInFlightRef = useRef<Set<string>>(new Set());
  const adminTaskAlertsEnabledRef = useRef<boolean>(true);
  const backStateRef = useRef({
    firebaseUid: null as string | null,
    appMode: 'user' as AppMode,
    screen: 'splash' as UserScreenId,
    previousScreen: 'home' as UserScreenId,
    screenIndexOpen: false,
    exitDialogOpen: false,
  });

  useEffect(() => {
    adminTaskAlertsEnabledRef.current =
      state.taskSettings.autoNotify?.adminTaskAlerts ?? true;
  }, [state.taskSettings.autoNotify?.adminTaskAlerts]);

  useEffect(() => {
    backStateRef.current = {
      firebaseUid,
      appMode,
      screen,
      previousScreen,
      screenIndexOpen,
      exitDialogOpen,
    };
  }, [firebaseUid, appMode, screen, previousScreen, screenIndexOpen, exitDialogOpen]);

  // Save active screen & hub so switching to WhatsApp/Instagram/Play Store resumes right where user left off
  useEffect(() => {
    if (!authReady || !firebaseUid || appMode !== 'user') return;
    saveActiveRouteState(screen, pendingTaskHub ?? undefined);
  }, [authReady, firebaseUid, appMode, screen, pendingTaskHub]);

  // Smart Android Back button handler (go back inside app; show 3D Exit dialog only at root)
  useEffect(() => {
    try {
      return subscribeNativeBackButton(() => {
        const cur = backStateRef.current;
        if (cur.exitDialogOpen) {
          setExitDialogOpen(false);
          return;
        }
        if (cur.screenIndexOpen) {
          setScreenIndexOpen(false);
          return;
        }
        if (!cur.firebaseUid) {
          if (cur.screen === 'onboarding') {
            setScreen('splash');
            return;
          }
          setExitDialogOpen(true);
          return;
        }
        if (cur.appMode === 'admin') {
          setAppMode('user');
          return;
        }
        if (cur.screen !== 'home') {
          const target =
            cur.previousScreen && cur.previousScreen !== cur.screen && cur.previousScreen !== 'splash' && cur.previousScreen !== 'onboarding' && cur.previousScreen !== 'auth'
              ? cur.previousScreen
              : 'home';
          setPreviousScreen('home');
          setScreen(target);
          return;
        }
        setExitDialogOpen(true);
      });
    } catch {
      return undefined;
    }
  }, []);

  const isAdmin = isAuthorizedAdminEmail(firebaseEmail);

  const showToast = (message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}`;
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3400);
  };

  // Startup connection check + Auth listener with safety timeout
  useEffect(() => {
    let settled = false;
    const safetyTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setAuthReady(true);
      }
    }, 4000);

    try {
      void testFirestoreConnection();
    } catch {
      // Ignore connection probe failures during cold offline start
    }

    let unsub: (() => void) | undefined;
    try {
      unsub = onAuthStateChanged(
        auth,
        async (fbUser) => {
          if (fbUser) {
            try {
              await ensureUserDocument(fbUser);
            } catch (err) {
              console.error('User profile bootstrap warning:', err);
            }
            setFirebaseUid(fbUser.uid);
            setFirebaseEmail(fbUser.email);
            const restored = restoreActiveRouteState();
            if (restored) {
              setScreen((prev) =>
                prev === 'splash' || prev === 'onboarding' || prev === 'auth' ? restored.screen : prev,
              );
              if (restored.screen === 'tasks' && restored.hub) {
                setPendingTaskHub(restored.hub);
              }
            } else {
              setScreen((prev) =>
                prev === 'splash' || prev === 'onboarding' || prev === 'auth' ? 'home' : prev,
              );
            }
          } else {
            setFirebaseUid(null);
            setFirebaseEmail(null);
            setAppMode('user');
            setState(createInitialMiniXState());
          }
          settled = true;
          window.clearTimeout(safetyTimer);
          setAuthReady(true);
        },
        (err) => {
          console.error('Auth listener warning:', err);
          settled = true;
          window.clearTimeout(safetyTimer);
          setAuthReady(true);
        },
      );
    } catch (err) {
      console.error('Auth initialization warning:', err);
      settled = true;
      window.clearTimeout(safetyTimer);
      setAuthReady(true);
    }

    return () => {
      window.clearTimeout(safetyTimer);
      if (typeof unsub === 'function') {
        unsub();
      }
    };
  }, []);

  // Real-time online presence heartbeat for authenticated sessions
  useEffect(() => {
    if (!authReady || !firebaseUid) return;
    void updateUserPresence(firebaseUid, true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updateUserPresence(firebaseUid, true);
      }
    }, 45000);
    const onVisibility = () => {
      void updateUserPresence(firebaseUid, document.visibilityState === 'visible');
    };
    const onUnload = () => {
      void updateUserPresence(firebaseUid, false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [authReady, firebaseUid]);

  // Register push service worker & optional OneSignal when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUid) return;
    void registerPushServiceWorker();
    initOptionalOneSignalIfPermitted(firebaseUid);
  }, [authReady, firebaseUid]);

  // Real-time Firestore Listeners (gated strictly on authReady + firebaseUid)
  useEffect(() => {
    if (!authReady || !firebaseUid) return;

    userNotifInitRef.current = false;
    seenUserNotifIdsRef.current = new Set();
    adminAlertInitRef.current = false;
    seenAdminAlertIdsRef.current = new Set();

    const unsubs: Array<() => void> = [];
    const adminFlag = isAuthorizedAdminEmail(firebaseEmail);

    // 1. User Profile & Live Balance
    unsubs.push(
      onSnapshot(
        doc(db, 'users', firebaseUid),
        (snap) => {
          if (!snap.exists()) return;
          const d = snap.data();
          setState((prev) => ({
            ...prev,
            user: {
              ...prev.user,
              uid: d.uid || firebaseUid,
              displayName: d.displayName || 'MINI X Member',
              email: d.email || firebaseEmail || '',
              photoURL: d.photoURL || '',
              referralCode: d.referralCode || 'MINIX',
              joinedAt: d.createdAt || prev.user.joinedAt,
              tier: d.tier || 'Member',
              role: adminFlag ? 'admin' : 'user',
              isAuthenticated: true,
              notificationsEnabled: d.notificationsEnabled ?? true,
              payoutAlertsEnabled: d.payoutAlertsEnabled ?? true,
              biometricLockEnabled: d.biometricLockEnabled ?? false,
              lastCheckInDate: d.lastCheckInDate || null,
              checkInStreak: Number(d.checkInStreak || 0),
              referredByCode: d.referredByCode || '',
              referredByUid: d.referredByUid || '',
              wbCompletedCount: Number(d.wbCompletedCount || 0),
              savedPayoutName: d.savedPayoutName || '',
              savedPayoutEmail: d.savedPayoutEmail || '',
              savedPayoutUpi: d.savedPayoutUpi || '',
            },
            wallet: {
              availableCoins: Number(d.availableCoins || 0),
              pendingCoins: Number(d.pendingCoins || 0),
              lifetimeEarnedCoins: Number(d.lifetimeEarnedCoins || 0),
              lifetimeRedeemedCoins: Number(d.lifetimeRedeemedCoins || 0),
            },
            firebaseStatus: {
              ...prev.firebaseStatus,
              mode: 'connected',
              lastSyncedAt: new Date().toISOString(),
            },
          }));
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${firebaseUid}`),
      ),
    );

    // 2. Settings (WB/TG schedules, Daily Bonus rewards, Telegram link)
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'task_config'),
        (snap) => {
          if (!snap.exists()) return;
          const d = snap.data() as Partial<TaskSettingsDoc>;
          setState((prev) => ({
            ...prev,
            taskSettings: {
              wbSchedule: { ...DEFAULT_TASK_SETTINGS.wbSchedule, ...(d.wbSchedule ?? {}) },
              tgSchedule: { ...DEFAULT_TASK_SETTINGS.tgSchedule, ...(d.tgSchedule ?? {}) },
              wbTaskConfig: { ...DEFAULT_TASK_SETTINGS.wbTaskConfig, ...(d.wbTaskConfig ?? {}) },
              tgTaskConfig: { ...DEFAULT_TASK_SETTINGS.tgTaskConfig, ...(d.tgTaskConfig ?? {}) },
              dailyBonus: { ...DEFAULT_TASK_SETTINGS.dailyBonus, ...(d.dailyBonus ?? {}) },
              telegramChannelLink: d.telegramChannelLink ?? DEFAULT_TASK_SETTINGS.telegramChannelLink,
              coinConfig: { ...DEFAULT_TASK_SETTINGS.coinConfig, ...(d.coinConfig ?? {}) },
              autoNotify: { ...DEFAULT_AUTO_NOTIFY_CONFIG, ...(d.autoNotify ?? {}) },
              autoAlertLog: d.autoAlertLog ?? {},
              appTaskCarouselSeconds:
                typeof d.appTaskCarouselSeconds === 'number' && d.appTaskCarouselSeconds >= 1
                  ? d.appTaskCarouselSeconds
                  : DEFAULT_TASK_SETTINGS.appTaskCarouselSeconds,
              referralDownloadUrl: d.referralDownloadUrl ?? '',
              referralShareMessage: d.referralShareMessage ?? '',
            },
            config: { ...prev.config, ...(d.coinConfig ?? {}) },
          }));
        },
        (err) => console.error('Settings sync warning:', err),
      ),
    );

    // 3. Dynamic Tasks
    unsubs.push(
      onSnapshot(
        query(collection(db, 'tasks'), limit(100)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as RewardTask), id: d.id }));
          items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setState((prev) => ({ ...prev, tasks: items }));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'tasks'),
      ),
    );

    // 4. Ledger
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'users', firebaseUid, 'ledger'),
          orderBy('createdAt', 'desc'),
          limit(100),
        ),
        (snap) => {
          const ledger = snap.docs.map((d) => ({ ...(d.data() as LedgerEntry), id: d.id }));
          setState((prev) => ({ ...prev, ledger }));
        },
        (err) => console.error('Ledger listener warning:', err),
      ),
    );

    // 5. Notifications
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'users', firebaseUid, 'notifications'),
          orderBy('createdAt', 'desc'),
          limit(60),
        ),
        (snap) => {
          const notifications = snap.docs.map((d) => ({
            ...(d.data() as AppNotification),
            id: d.id,
          }));
          if (!userNotifInitRef.current) {
            userNotifInitRef.current = true;
            notifications.forEach((n) => seenUserNotifIdsRef.current.add(n.id));
          } else {
            for (const n of notifications) {
              if (!seenUserNotifIdsRef.current.has(n.id)) {
                seenUserNotifIdsRef.current.add(n.id);
                if (!n.isRead) {
                  void showLocalMobileNotification({
                    title: n.title,
                    body: n.message,
                    imageUrl: n.imageUrl,
                    tag: `minix-ntf-${n.id}`,
                  });
                }
              }
            }
          }
          setState((prev) => ({ ...prev, notifications }));
        },
        (err) => console.error('Notifications listener warning:', err),
      ),
    );

    // 6. Task Submissions (All for Admin, scoped to userId for members)
    const subQuery = adminFlag
      ? query(collection(db, 'task_submissions'), limit(150))
      : query(
          collection(db, 'task_submissions'),
          where('userId', '==', firebaseUid),
          limit(100),
        );
    unsubs.push(
      onSnapshot(
        subQuery,
        (snap) => {
          const submissions = snap.docs.map((d) => {
            const data = d.data() as Partial<TaskSubmission>;
            return {
              ...data,
              id: d.id,
              messages: Array.isArray(data.messages) ? data.messages : [],
            } as TaskSubmission;
          });
          submissions.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setState((prev) => ({
            ...prev,
            submissions,
            completedTaskIds: submissions
              .filter((s) => s.userId === firebaseUid && s.status === 'approved')
              .map((s) => s.taskId),
          }));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'task_submissions'),
      ),
    );

    // 6b. Repeatable 5-Step Live WB & TG Sessions
    const liveQuery = adminFlag
      ? query(collection(db, 'live_sessions'), limit(150))
      : query(
          collection(db, 'live_sessions'),
          where('userId', '==', firebaseUid),
          limit(60),
        );
    unsubs.push(
      onSnapshot(
        liveQuery,
        (snap) => {
          const liveSessions = snap.docs.map((d) => {
            const data = d.data() as Partial<LiveSession>;
            return {
              ...data,
              id: d.id,
              history: Array.isArray(data.history) ? data.history : [],
            } as LiveSession;
          });
          liveSessions.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setState((prev) => ({ ...prev, liveSessions }));
        },
        (err) => console.error('Live sessions sync warning:', err),
      ),
    );

    // 7. Redeem Options
    unsubs.push(
      onSnapshot(
        query(collection(db, 'redeem_options'), limit(50)),
        (snap) => {
          if (snap.empty) {
            setState((prev) => ({ ...prev, redeemOptions: DEFAULT_REDEEM_OPTIONS }));
            return;
          }
          const redeemOptions = snap.docs.map((d) => ({
            ...(d.data() as RedeemOption),
            id: d.id,
          }));
          setState((prev) => ({ ...prev, redeemOptions }));
        },
        (err) => console.error('Redeem options listener warning:', err),
      ),
    );

    // 8. Redemption Requests
    const payoutQuery = adminFlag
      ? query(collection(db, 'redemption_requests'), limit(100))
      : query(
          collection(db, 'redemption_requests'),
          where('userId', '==', firebaseUid),
          limit(50),
        );
    unsubs.push(
      onSnapshot(
        payoutQuery,
        (snap) => {
          const redemptionRequests = snap.docs.map((d) => ({
            ...(d.data() as RedemptionRequest),
            id: d.id,
          }));
          redemptionRequests.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setState((prev) => ({ ...prev, redemptionRequests }));
        },
        (err) => console.error('Payouts listener warning:', err),
      ),
    );

    // 9. Promo Redemptions
    const promoRedQuery = adminFlag
      ? query(collection(db, 'promo_redemptions'), limit(150))
      : query(
          collection(db, 'promo_redemptions'),
          where('userId', '==', firebaseUid),
          limit(50),
        );
    unsubs.push(
      onSnapshot(
        promoRedQuery,
        (snap) => {
          const promoRedemptions = snap.docs.map((d) => ({
            ...(d.data() as PromoRedemption),
            id: d.id,
          }));
          promoRedemptions.sort((a, b) => (b.redeemedAt || '').localeCompare(a.redeemedAt || ''));
          setState((prev) => ({ ...prev, promoRedemptions }));
        },
        (err) => console.error('Promo redemptions warning:', err),
      ),
    );

    // 9b. Real-time Referral Records (invited by current user)
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'referrals'),
          where('referrerUid', '==', firebaseUid),
          limit(100),
        ),
        (snap) => {
          const referrals = snap.docs.map((d) => ({
            ...(d.data() as ReferralRecord),
            id: d.id,
          }));
          referrals.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setState((prev) => ({ ...prev, referrals }));
        },
        (err) => console.error('Referrals listener warning:', err),
      ),
    );

    // 10. Admin-only collections (Promo Codes catalog + Members list)
    if (adminFlag) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'promo_codes'), limit(100)),
          (snap) => {
            const promoCodes = snap.docs.map((d) => ({ ...(d.data() as PromoCode), id: d.id }));
            setState((prev) => ({ ...prev, promoCodes }));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'promo_codes'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'referrals'), limit(200)),
          (snap) => {
            const allReferrals = snap.docs.map((d) => ({
              ...(d.data() as ReferralRecord),
              id: d.id,
            }));
            setState((prev) => ({ ...prev, allReferrals }));
          },
          (err) => console.error('Admin referrals sync warning:', err),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(200)),
          (snap) => {
            const allUsers = snap.docs.map((d) => {
              const ud = d.data();
              return {
                uid: ud.uid || d.id,
                displayName: ud.displayName || 'Member',
                email: ud.email || '',
                referralCode: ud.referralCode || '',
                referredByCode: ud.referredByCode || '',
                referredByUid: ud.referredByUid || '',
                savedPayoutName: ud.savedPayoutName || '',
                savedPayoutEmail: ud.savedPayoutEmail || '',
                savedPayoutUpi: ud.savedPayoutUpi || '',
                isOnline: ud.isOnline ?? false,
                lastActiveAt: ud.lastActiveAt || '',
                joinedAt: ud.createdAt || '',
                tier: ud.tier || 'Member',
                role: ud.role || 'user',
                isAuthenticated: true,
                notificationsEnabled: ud.notificationsEnabled ?? true,
                payoutAlertsEnabled: ud.payoutAlertsEnabled ?? true,
                biometricLockEnabled: ud.biometricLockEnabled ?? false,
                lastCheckInDate: ud.lastCheckInDate || null,
                checkInStreak: Number(ud.checkInStreak || 0),
                availableCoins: Number(ud.availableCoins || 0),
                pendingCoins: Number(ud.pendingCoins || 0),
                lifetimeEarnedCoins: Number(ud.lifetimeEarnedCoins || 0),
                lifetimeRedeemedCoins: Number(ud.lifetimeRedeemedCoins || 0),
              } as UserProfile & WalletSummary;
            });
            setState((prev) => ({ ...prev, allUsers }));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
        ),
      );

      // Admin-only real-time task/mobile-confirm/payout alerts
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'admin_alerts'),
            orderBy('createdAt', 'desc'),
            limit(60),
          ),
          (snap) => {
            const adminAlerts = snap.docs.map((d) => ({
              ...(d.data() as AdminAlert),
              id: d.id,
            }));
            if (!adminAlertInitRef.current) {
              adminAlertInitRef.current = true;
              adminAlerts.forEach((a) => seenAdminAlertIdsRef.current.add(a.id));
            } else {
              for (const a of adminAlerts) {
                if (!seenAdminAlertIdsRef.current.has(a.id)) {
                  seenAdminAlertIdsRef.current.add(a.id);
                  if (!a.isRead) {
                    showToast(`${a.title}: ${a.message}`, 'info');
                    if (adminTaskAlertsEnabledRef.current) {
                      void showLocalMobileNotification({
                        title: a.title,
                        body: a.message,
                        tag: `minix-adm-${a.id}`,
                      });
                    }
                  }
                }
              }
            }
            setState((prev) => ({ ...prev, adminAlerts }));
          },
          (err) => console.error('Admin alerts sync warning:', err),
        ),
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, firebaseUid, firebaseEmail]);

  // Automatic Daily WB & TG Task Window Alerts (Open + Ending Soon)
  useEffect(() => {
    if (!authReady || !firebaseUid) return;

    const runCheck = () => {
      const autoCfg = { ...DEFAULT_AUTO_NOTIFY_CONFIG, ...(state.taskSettings.autoNotify ?? {}) };
      const alertLog = state.taskSettings.autoAlertLog ?? {};
      const checks: Array<{
        cat: 'wb' | 'tg';
        label: string;
        openEnabled: boolean;
        sched: typeof state.taskSettings.wbSchedule;
      }> = [
        {
          cat: 'wb',
          label: 'WB Task',
          openEnabled: autoCfg.autoWbOpen,
          sched: state.taskSettings.wbSchedule,
        },
        {
          cat: 'tg',
          label: 'TG Task',
          openEnabled: autoCfg.autoTgOpen,
          sched: state.taskSettings.tgSchedule,
        },
      ];

      for (const item of checks) {
        const st = getScheduleAlertState(item.sched, autoCfg.endingMinutesBefore);
        if (!st.isOpen) continue;

        const events: Array<{ key: string; enabled: boolean; title: string; message: string }> = [
          {
            key: `${item.cat}_open_${st.dateKey}`,
            enabled: item.openEnabled && st.isOpeningNow,
            title: st.isSundayOpen
              ? `${item.label} Sunday Special Open!`
              : `${item.label} Live Open Hai!`,
            message: st.isSundayOpen
              ? `Aaj Sunday hai! ${item.label} poore din open rahega. Abhi start karke coins kamayein!`
              : `${item.label} abhi open ho chuka hai. Jaldi task start karein aur reward paayein!`,
          },
          {
            key: `${item.cat}_ending_${st.dateKey}`,
            enabled: autoCfg.autoEndingReminder && st.isEndingSoon,
            title: `${item.label} Band Hone Wala Hai!`,
            message: `Sirf ${st.remainingMinutes} minute bache hain! ${item.label} jaldi complete karein.`,
          },
        ];

        for (const ev of events) {
          if (!ev.enabled) continue;

          // Immediate local mobile notification for this device (deduplicated per day)
          const lsKey = `minix_auto_${ev.key}`;
          try {
            if (!window.localStorage.getItem(lsKey)) {
              window.localStorage.setItem(lsKey, '1');
              void showLocalMobileNotification({
                title: ev.title,
                body: ev.message,
                tag: ev.key,
              });
            }
          } catch {
            // Storage unavailable
          }

          // Admin-side broadcast to every user's Firestore notification inbox (dedup via autoAlertLog)
          if (
            isAdmin &&
            state.allUsers.length > 0 &&
            !alertLog[ev.key] &&
            !autoAlertInFlightRef.current.has(ev.key)
          ) {
            autoAlertInFlightRef.current.add(ev.key);
            void recordAutoAlertSent(ev.key)
              .then(() =>
                adminSendNotification({
                  recipientIds: state.allUsers.map((u) => u.uid),
                  title: ev.title,
                  message: ev.message,
                  category: 'rewards',
                }).then(() =>
                  sendOneSignalPushFromAdmin({
                    title: ev.title,
                    message: ev.message,
                    target: 'all',
                    url: '/',
                  }),
                ),
              )
              .catch(() => {
                autoAlertInFlightRef.current.delete(ev.key);
              });
          }
        }
      }
    };

    runCheck();
    const timer = window.setInterval(runCheck, 30000);
    return () => window.clearInterval(timer);
  }, [authReady, firebaseUid, isAdmin, state.taskSettings, state.allUsers]);

  const navigateTo = (target: UserScreenId) => {
    if (target !== screen) setPreviousScreen(screen);
    setScreen(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDailyCheckIn = async () => {
    if (!firebaseUid) return;
    try {
      const { rewardCoins } = await claimDailyBonusTransaction(firebaseUid, state.taskSettings);
      showToast(`+${formatCoins(rewardCoins)} coins credited from Daily Bonus!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim Daily Bonus.', 'error');
      throw err;
    }
  };

  const handleSubmitTask = async (
    task: RewardTask,
    payload: { mobileNumber?: string; proofText?: string; proofImageUrl?: string },
  ) => {
    if (!firebaseUid) return;
    await submitTaskForApproval({
      task,
      user: {
        uid: firebaseUid,
        displayName: state.user.displayName,
        email: state.user.email,
      },
      mobileNumber: payload.mobileNumber,
      proofText: payload.proofText,
      proofImageUrl: payload.proofImageUrl,
    });
    showToast('Submitted! Verification is in progress.', 'success');
  };

  const handleClickOkay = async (submissionId: string) => {
    await markSubmissionOkayClicked(submissionId);
  };

  const handleRedeemPromo = async (code: string) => {
    if (!firebaseUid) throw new Error('Please sign in first.');
    const result = await redeemPromoCodeTransaction({
      rawCode: code,
      user: {
        uid: firebaseUid,
        displayName: state.user.displayName,
        email: state.user.email,
      },
    });
    showToast(`+${formatCoins(result.rewardCoins)} coins credited from promo code.`, 'success');
    return result;
  };

  const handleSubmitRedemption = async (
    option: RedeemOption,
    amountInr: number,
    recipient: string,
    payoutMeta?: { name?: string; email?: string; upi?: string; saveForFuture?: boolean },
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUid) return { ok: false, error: 'Please sign in first.' };
    try {
      await submitRedemptionTransaction({
        user: {
          uid: firebaseUid,
          displayName: state.user.displayName,
          email: state.user.email,
        },
        option,
        amountInr,
        coinsPerInr: state.config.coinsPerInr,
        recipient,
        payoutName: payoutMeta?.name,
        payoutEmail: payoutMeta?.email,
        payoutUpi: payoutMeta?.upi,
      });
      if (payoutMeta?.saveForFuture) {
        void updateUserPayoutDetails(firebaseUid, {
          name: payoutMeta.name || state.user.savedPayoutName || state.user.displayName,
          email: payoutMeta.email || state.user.savedPayoutEmail || state.user.email,
          upi: payoutMeta.upi ?? state.user.savedPayoutUpi ?? '',
        });
      }
      showToast(`₹${amountInr} ${option.shortLabel} request queued.`, 'success');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Redemption failed.';
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const handleSignOut = async () => {
    clearActiveRouteState();
    await signOut(auth);
    setAppMode('user');
    setScreen('auth');
    showToast('Signed out.', 'info');
  };

  const unreadCount = state.notifications.filter((n) => !n.isRead).length;

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="min-h-screen w-full bg-[#070312] flex flex-col items-center justify-center gap-4">
        <BrandMark size="lg" showTagline />
        <p className="text-xs text-[#8E82AA]">Connecting to MINI X…</p>
      </div>
    );
  }

  // Unauthenticated Entry Screens
  if (!firebaseUid) {
    const hasSeenOnboarding = (() => {
      try {
        return window.localStorage.getItem('minix_onboarding_seen') === '1';
      } catch {
        return false;
      }
    })();

    const finishOnboarding = () => {
      try {
        window.localStorage.setItem('minix_onboarding_seen', '1');
      } catch {
        // Storage unavailable
      }
      navigateTo('auth');
    };

    return (
      <div className="min-h-screen w-full bg-[#070312]">
        {screen === 'splash' && (
          <SplashScreen
            onContinue={() => navigateTo(hasSeenOnboarding ? 'auth' : 'onboarding')}
            onJumpToApp={finishOnboarding}
          />
        )}
        {screen === 'onboarding' && (
          <OnboardingScreen
            onComplete={finishOnboarding}
            onSkip={finishOnboarding}
          />
        )}
        {(screen === 'auth' ||
          (screen !== 'splash' && screen !== 'onboarding')) && (
          <AuthScreen onSignedIn={() => navigateTo('home')} />
        )}
        <ExitConfirmDialog
          open={exitDialogOpen}
          onCancel={() => setExitDialogOpen(false)}
          onExit={() => {
            setExitDialogOpen(false);
            void exitNativeApp();
          }}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    );
  }

  // Authorized Admin Panel (strictly gated on jsbhaijsbhai8@gmail.com)
  if (appMode === 'admin' && isAdmin) {
    return (
      <>
        <AdminPanel
          state={state}
          onExitAdmin={() => setAppMode('user')}
          onInitDefaults={async () => {
            await initializeAdminDefaults();
            showToast('Starter WB & TG tasks and schedules initialized.', 'success');
          }}
          onSaveSettings={saveTaskSettings}
          onSaveTask={async (task) => {
            await saveTaskDoc(task);
          }}
          onToggleTask={toggleTaskActive}
          onDeleteTask={deleteTaskDoc}
          onSendMessage={adminSendSubmissionMessage}
          onDecideSubmission={async (submissionId, decision, note) => {
            await adminDecideSubmission({ submissionId, decision, adminNote: note });
          }}
          onSendLiveCode={adminSendLiveCode}
          onSendLiveNumberAndMsg={adminSendLiveNumberAndMsg}
          onDecideLiveSession={adminDecideLiveSession}
          onSavePromo={savePromoCodeDoc}
          onTogglePromo={togglePromoEnabled}
          onDeletePromo={deletePromoDoc}
          onAddRedeemOption={async (opt) => {
            await saveRedeemOptionDoc({ ...opt, sortOrder: state.redeemOptions.length + 1 });
          }}
          onToggleRedeemOption={toggleRedeemOptionDoc}
          onDeleteRedeemOption={deleteRedeemOptionDoc}
          onPayoutDecision={async (reqId, status, note) => {
            await adminDecidePayout(reqId, status, note);
            showToast(status === 'approved' ? 'Payout approved.' : 'Payout refunded.', 'info');
          }}
          onSendNotification={async (params) => {
            const count = await adminSendNotification(params);
            const target =
              params.recipientIds.length === state.allUsers.length && state.allUsers.length > 0
                ? 'all'
                : 'users';
            const pushRes = await sendOneSignalPushFromAdmin({
              title: params.title,
              message: params.message,
              imageUrl: params.imageUrl,
              target,
              recipientIds: target === 'users' ? params.recipientIds : undefined,
              url: '/',
            });
            if (pushRes.ok) {
              showToast(`OneSignal mobile push sent (${pushRes.recipients ?? 0} devices)!`, 'success');
            }
            return count;
          }}
          onSaveAutoNotify={async (autoNotify: AutoNotifyConfig) => {
            await saveTaskSettings({
              ...state.taskSettings,
              autoNotify,
            });
          }}
          onMarkAdminAlertRead={markAdminAlertRead}
          onMarkAllAdminAlertsRead={async () => {
            const ids = state.adminAlerts.filter((a) => !a.isRead).map((a) => a.id);
            await markAllAdminAlertsRead(ids);
          }}
          onNotify={showToast}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  // Authenticated Main App Shell
  return (
    <div className="min-h-screen w-full text-[#F8F6FC] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-[264px] shrink-0 flex-col bg-[#0D071B]/98 border-r border-purple-400/15 sticky top-0 h-screen">
        <div className="px-6 py-6 border-b border-white/[0.06]">
          <BrandMark size="md" showTagline />
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = screen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo(tab.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#23163A] text-[#F0D27D] hairline-gold'
                    : 'text-[#B4ABCA] hover:text-[#F6F4FA] hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-1">
            <button
              type="button"
              onClick={() => navigateTo('referrals')}
              className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                screen === 'referrals'
                  ? 'bg-[#23163A] text-[#F0D27D] hairline-gold'
                  : 'text-[#867D9B] hover:text-[#F6F4FA] hover:bg-white/[0.04]'
              }`}
            >
              <Users className="h-[18px] w-[18px] shrink-0" />
              <span>Referrals</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('notifications')}
              className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                screen === 'notifications'
                  ? 'bg-[#23163A] text-[#F0D27D] hairline-gold'
                  : 'text-[#867D9B] hover:text-[#F6F4FA] hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Bell className="h-[18px] w-[18px] shrink-0" />
                <span>Notifications</span>
              </span>
              {unreadCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-[#F0D27D]">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-white/[0.06] space-y-2.5">
          <div className="px-3 py-2.5 rounded-xl bg-[#130F1D] hairline-border flex items-center justify-between">
            <span className="text-xs text-[#867D9B]">Balance</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-[#F0D27D]">
              {formatCoins(state.wallet.availableCoins)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setScreenIndexOpen(true)}
            className="w-full min-h-[36px] rounded-xl text-xs text-[#867D9B] hover:text-[#F6F4FA] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Screens</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {!hideMobileHeader && (
          <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#0B0618]/98 border-b border-purple-400/15 flex items-center justify-between gap-4">
            <BrandMark size="sm" />
          </header>
        )}

        <main className={`flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 pb-24 lg:py-8 ${hideMobileHeader ? 'pt-3' : 'pt-5'}`}>
          {screen === 'home' && (
            <HomeScreen
              state={state}
              onNavigate={navigateTo}
              onOpenTaskCategory={(category) => {
                setPendingTaskHub(category);
                navigateTo('tasks');
              }}
              onDailyCheckIn={handleDailyCheckIn}
              onSelectTask={() => navigateTo('tasks')}
            />
          )}
          {screen === 'tasks' && (
            <TasksScreen
              state={state}
              initialHub={pendingTaskHub}
              onInitialHubConsumed={() => setPendingTaskHub(null)}
              onDailyCheckIn={handleDailyCheckIn}
              onSubmitTask={handleSubmitTask}
              onClickOkay={handleClickOkay}
              onRedeemPromo={handleRedeemPromo}
              onStartLiveSession={async (category, mobileNumber) => {
                if (!firebaseUid) return;
                const rewardCoins =
                  category === 'wb'
                    ? state.taskSettings.wbTaskConfig.rewardCoins
                    : state.taskSettings.tgTaskConfig.rewardCoins;
                await createLiveSession({
                  category,
                  user: {
                    uid: firebaseUid,
                    displayName: state.user.displayName,
                    email: state.user.email,
                  },
                  mobileNumber,
                  rewardCoins,
                });
                showToast(`${category.toUpperCase()} Task submitted! Please wait for your live code.`, 'success');
              }}
              onSubmitAfterCode={async (sessionId) => {
                const s = state.liveSessions.find((x) => x.id === sessionId);
                await userSubmitAfterCode(
                  sessionId,
                  firebaseUid && s
                    ? {
                        uid: firebaseUid,
                        displayName: state.user.displayName,
                        category: s.category,
                        mobileNumber: s.mobileNumber,
                      }
                    : undefined,
                );
              }}
              onSubmitFinal={async (sessionId) => {
                const s = state.liveSessions.find((x) => x.id === sessionId);
                await userSubmitFinal(
                  sessionId,
                  firebaseUid && s
                    ? {
                        uid: firebaseUid,
                        displayName: state.user.displayName,
                        category: s.category,
                        mobileNumber: s.mobileNumber,
                      }
                    : undefined,
                );
              }}
              onOpenNotifications={() => navigateTo('notifications')}
              onFullScreenHeaderChange={setHideMobileHeader}
              onNotify={showToast}
            />
          )}
          {screen === 'wallet' && (
            <WalletScreen state={state} onNavigate={navigateTo} />
          )}
          {screen === 'redeem' && (
            <RedeemScreen
              state={state}
              onBack={() => navigateTo(previousScreen === 'redeem' ? 'home' : previousScreen)}
              onSavePayoutDetails={async (details) => {
                if (!firebaseUid) return;
                await updateUserPayoutDetails(firebaseUid, details);
                showToast('Payout details saved!', 'success');
              }}
              onSubmitRedemption={handleSubmitRedemption}
            />
          )}
          {screen === 'referrals' && (
            <ReferralsScreen
              state={state}
              onBack={() =>
                navigateTo(previousScreen === 'referrals' ? 'profile' : previousScreen)
              }
              onApplyReferralCode={async (code) => {
                if (!firebaseUid) throw new Error('Please sign in first.');
                const res = await applyReferralCodeTransaction({
                  rawCode: code,
                  user: {
                    uid: firebaseUid,
                    displayName: state.user.displayName,
                    ownReferralCode: state.user.referralCode,
                  },
                  rewardCoins: state.config.referralBonusCoins,
                });
                showToast(`Referral code ${res.code} applied!`, 'success');
                return res;
              }}
              onNotify={(msg, tone) => showToast(msg, tone)}
            />
          )}
          {screen === 'notifications' && (
            <NotificationsScreen
              notifications={state.notifications}
              userUid={firebaseUid}
              userEmail={firebaseEmail || state.user.email}
              isAdmin={isAdmin}
              onBack={() =>
                navigateTo(previousScreen === 'notifications' ? 'home' : previousScreen)
              }
              onMarkAllRead={async () => {
                for (const n of state.notifications) {
                  if (!n.isRead && firebaseUid) {
                    await markNotificationRead(firebaseUid, n.id);
                  }
                }
              }}
              onMarkOneRead={async (id) => {
                if (firebaseUid) await markNotificationRead(firebaseUid, id);
              }}
              onNotify={showToast}
            />
          )}
          {screen === 'profile' && (
            <ProfileScreen
              state={state}
              onNavigate={navigateTo}
              onOpenAdmin={() => setAppMode('admin')}
              onUpdateDisplayName={async (newName) => {
                if (firebaseUid) {
                  await updateUserDisplayName(firebaseUid, newName);
                  showToast('Profile name updated.', 'success');
                }
              }}
              onTogglePreference={async (key) => {
                if (firebaseUid) {
                  await updateUserPreference(firebaseUid, key, !state.user[key]);
                }
              }}
              onSignOut={handleSignOut}
            />
          )}
        </main>

        <BottomNav activeScreen={screen} onNavigate={navigateTo} />
      </div>

      <Dialog
        open={screenIndexOpen}
        onClose={() => setScreenIndexOpen(false)}
        title="MINI X Navigation"
      >
        <div className="space-y-2">
          {SCREEN_DIRECTORY.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setScreenIndexOpen(false);
                navigateTo(item.id);
              }}
              className={`w-full min-h-[46px] px-4 rounded-xl flex items-center justify-between text-sm cursor-pointer ${
                screen === item.id
                  ? 'bg-[#23163A] text-[#F0D27D] hairline-gold'
                  : 'bg-[#0D0A14] text-[#F6F4FA] hairline-border'
              }`}
            >
              <span>{item.label}</span>
              <span className="text-xs text-[#867D9B]">{item.group}</span>
            </button>
          ))}
        </div>
      </Dialog>

      <ExitConfirmDialog
        open={exitDialogOpen}
        onCancel={() => setExitDialogOpen(false)}
        onExit={() => {
          setExitDialogOpen(false);
          void exitNativeApp();
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
