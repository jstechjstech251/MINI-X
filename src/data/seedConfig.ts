import { DEFAULT_COIN_CONFIG } from '../services/currency';
import { DEFAULT_WB_TG_SCHEDULE } from '../services/schedule';
import type {
  DailyBonusConfig,
  MiniXState,
  RedeemOption,
  RewardTask,
  TaskSettingsDoc,
} from '../types/models';

export const DEFAULT_DAILY_BONUS: DailyBonusConfig = {
  enabled: true,
  rewards: [0.12, 0.15, 0.20, 0.25, 0.30, 0.40, 0.65],
  streakResetEnabled: true,
};

export const DEFAULT_WB_TASK_CONFIG = {
  title: 'WB Live Task',
  rewardCoins: 0.20,
  requireMobile: true,
  demoMediaUrl: '',
  demoMediaType: 'none' as const,
  rulesText: 'Enter your mobile number, follow the live code and number + message shown on screen, and submit for approval within 1 minute.',
};

export const DEFAULT_TG_TASK_CONFIG = {
  title: 'TG Live Task',
  rewardCoins: 0.20,
  requireMobile: true,
  demoMediaUrl: '',
  demoMediaType: 'none' as const,
  rulesText: 'Enter your mobile number, follow the live code and number + message shown on screen, and submit for approval within 1 minute.',
};

export const DEFAULT_AUTO_NOTIFY_CONFIG = {
  autoWbOpen: true,
  autoTgOpen: true,
  autoEndingReminder: true,
  endingMinutesBefore: 15,
  adminTaskAlerts: true,
};

export const DEFAULT_REFERRAL_SHARE_MESSAGE =
  'Join MINI X — Mini Rewards. Big Experience!\nComplete simple daily tasks, earn coins & redeem via UPI, Amazon, Flipkart & Redeem Codes.';

export function buildReferralShareMessage(params: {
  referralCode: string;
  downloadUrl?: string | null;
  customMessage?: string | null;
}): string {
  const code = params.referralCode.trim() || 'MINIX';
  const body = (params.customMessage ?? '').trim() || DEFAULT_REFERRAL_SHARE_MESSAGE;
  const link = (params.downloadUrl ?? '').trim();
  const lines = [body, '', `My Referral Code: ${code}`];
  if (link) {
    lines.push('Download App Now:', link);
  }
  return lines.join('\n');
}

export const DEFAULT_TASK_SETTINGS: TaskSettingsDoc = {
  wbSchedule: { ...DEFAULT_WB_TG_SCHEDULE },
  tgSchedule: { ...DEFAULT_WB_TG_SCHEDULE },
  wbTaskConfig: { ...DEFAULT_WB_TASK_CONFIG },
  tgTaskConfig: { ...DEFAULT_TG_TASK_CONFIG },
  dailyBonus: { ...DEFAULT_DAILY_BONUS },
  telegramChannelLink: 'https://t.me/',
  coinConfig: { ...DEFAULT_COIN_CONFIG },
  autoNotify: { ...DEFAULT_AUTO_NOTIFY_CONFIG },
  autoAlertLog: {},
  appTaskCarouselSeconds: 2,
  referralDownloadUrl: '',
  referralShareMessage: '',
};

export const DEFAULT_SEED_TASKS: RewardTask[] = [
  {
    id: 'wb_starter_01',
    title: 'WB Live Verification Task',
    subtitle: 'Open 5–7 PM IST · All Day Sunday · Live Approval',
    description:
      'Submit your request to start this WB Task. Once submitted, live instructions, rules, and copyable text will appear directly on this screen.',
    instructions:
      'Tap Confirm to enter the live review queue. Wait for the live message, copy any provided text or combo, review the rules, and tap Okay.',
    category: 'wb',
    requireMobile: false,
    requireProof: false,
    rewardCoins: 0.20,
    estimatedMinutes: 3,
    steps: [
      'Review task details and tap Confirm to enter the live queue',
      'Wait for live instructions or copyable combo to appear',
      'Tap Okay once ready for review and approval',
    ],
    dailyCap: 1,
    completionsCount: 0,
    isActive: true,
    createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'tg_starter_01',
    title: 'TG Live Verification Task',
    subtitle: 'Open 5–7 PM IST · All Day Sunday · Live Approval',
    description:
      'Submit your request for this TG Task. Live instructions, rules, and copyable text appear in real time directly inside your pending screen.',
    instructions:
      'Tap Confirm to submit. Keep this screen open to receive live updates, tap Copy on any text/combo, and click Okay to proceed.',
    category: 'tg',
    requireMobile: false,
    requireProof: false,
    rewardCoins: 0.20,
    estimatedMinutes: 3,
    steps: [
      'Enter optional mobile number if enabled for this task',
      'Tap Confirm to join the live TG approval queue',
      'Read live instructions, tap Okay, and receive 0.20 coins on approval',
    ],
    dailyCap: 1,
    completionsCount: 0,
    isActive: true,
    createdAt: '2026-12-02T09:00:00.000Z',
  },
];

export const DEFAULT_REDEEM_OPTIONS: RedeemOption[] = [
  {
    id: 'opt_upi',
    name: 'UPI Instant Transfer',
    shortLabel: 'UPI',
    description: 'Direct transfer to any verified UPI ID (GPay, PhonePe, Paytm, BHIM).',
    providerType: 'upi',
    inputLabel: 'UPI ID',
    inputPlaceholder: 'name@okaxis',
    fieldType: 'upi',
    minCoins: 20,
    denominationsInr: [10, 25, 50, 100],
    processingEta: 'Within 24 hours',
    isEnabled: true,
    sortOrder: 1,
  },
  {
    id: 'opt_redeem_code',
    name: 'Redeem Code Voucher',
    shortLabel: 'Redeem Code',
    description: 'Digital wallet or app store voucher code delivered to your verified email.',
    providerType: 'redeem_code',
    inputLabel: 'Delivery Email',
    inputPlaceholder: 'you@example.com',
    fieldType: 'code_delivery',
    minCoins: 20,
    denominationsInr: [10, 20, 50, 100],
    processingEta: 'Within 24 hours',
    isEnabled: true,
    sortOrder: 2,
  },
  {
    id: 'opt_amazon',
    name: 'Amazon Pay Gift Card',
    shortLabel: 'Amazon Gift Card',
    description: 'Redeemable across shopping, recharges, and bill payments on Amazon.in.',
    providerType: 'amazon',
    inputLabel: 'Amazon Account Email',
    inputPlaceholder: 'you@example.com',
    fieldType: 'email',
    minCoins: 20,
    denominationsInr: [10, 25, 50, 100],
    processingEta: '24–48 hours',
    isEnabled: true,
    sortOrder: 3,
  },
  {
    id: 'opt_flipkart',
    name: 'Flipkart Gift Card',
    shortLabel: 'Flipkart Gift Card',
    description: 'Issued as an electronic gift voucher usable across Flipkart categories.',
    providerType: 'flipkart',
    inputLabel: 'Flipkart Account Email',
    inputPlaceholder: 'you@example.com',
    fieldType: 'email',
    minCoins: 20,
    denominationsInr: [10, 25, 50, 100],
    processingEta: '24–48 hours',
    isEnabled: true,
    sortOrder: 4,
  },
];

export function createInitialMiniXState(): MiniXState {
  return {
    config: DEFAULT_COIN_CONFIG,
    taskSettings: DEFAULT_TASK_SETTINGS,
    user: {
      uid: '',
      displayName: 'Guest',
      email: '',
      referralCode: 'MINIX',
      joinedAt: new Date().toISOString(),
      tier: 'Member',
      role: 'user',
      isAuthenticated: false,
      notificationsEnabled: true,
      payoutAlertsEnabled: true,
      biometricLockEnabled: false,
      lastCheckInDate: null,
      checkInStreak: 0,
    },
    wallet: {
      availableCoins: 0,
      pendingCoins: 0,
      lifetimeEarnedCoins: 0,
      lifetimeRedeemedCoins: 0,
    },
    tasks: [],
    submissions: [],
    liveSessions: [],
    promoCodes: [],
    promoRedemptions: [],
    completedTaskIds: [],
    ledger: [],
    redeemOptions: DEFAULT_REDEEM_OPTIONS,
    redemptionRequests: [],
    notifications: [],
    adminAlerts: [],
    referrals: [],
    allReferrals: [],
    allUsers: [],
    hasCompletedOnboarding: false,
    firebaseStatus: {
      mode: 'connected',
      projectId: 'gen-lang-client-0287372502',
      lastSyncedAt: null,
    },
  };
}
