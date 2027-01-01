import type { ScheduleWindow } from '../services/schedule';

export type UserScreenId =
  | 'splash'
  | 'onboarding'
  | 'auth'
  | 'home'
  | 'tasks'
  | 'wallet'
  | 'redeem'
  | 'referrals'
  | 'notifications'
  | 'profile';

export type AppMode = 'user' | 'admin';

export type AdminSectionId =
  | 'overview'
  | 'daily_bonus'
  | 'wb_tasks'
  | 'copy_tasks'
  | 'app_tasks'
  | 'tg_tasks'
  | 'promo_codes'
  | 'submissions'
  | 'pending_approvals'
  | 'approved_tasks'
  | 'rejected_tasks'
  | 'redeem_options'
  | 'referrals'
  | 'payouts'
  | 'notifications'
  | 'users';

export type TaskCategory =
  | 'wb'
  | 'tg'
  | 'copy'
  | 'app'
  | 'quick'
  | 'survey'
  | 'offer'
  | 'referral'
  | 'checkin';

export type SubmissionCategory = 'wb' | 'tg' | 'copy' | 'app';

export type AppTaskSubType =
  | 'App Download'
  | 'App Installation'
  | 'Registration / Sign Up'
  | 'Profile Completion'
  | 'Game Tasks'
  | 'Other App Offers';

export type AppTaskSection = 'app_download' | 'review_earn' | 'follow_join';

export type LedgerEntryType = 'earned' | 'pending' | 'redeemed' | 'bonus' | 'rejected';

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export type RedemptionStatus = 'pending' | 'approved' | 'rejected';

export type RedeemFieldType = 'upi' | 'email' | 'code_delivery' | 'phone';

export type AsyncPreviewState = 'ready' | 'loading' | 'empty' | 'error';

export interface DailyBonusConfig {
  enabled: boolean;
  rewards: number[]; // Day 1..7 fractional coin values
  streakResetEnabled: boolean;
}

export interface CoinConfig {
  coinsPerInr: number; // 2 coins = ₹1 (20 coins = ₹10 minimum redeem)
  minRedeemCoins: number; // 20.00
  minRedeemInr: number; // 10.00
  dailyCheckInReward: number; // fallback fractional e.g. 0.12
  referralBonusCoins: number; // fractional e.g. 0.50
}

export interface LiveTaskConfig {
  title: string;
  rewardCoins: number; // default 0.20, editable from admin
  requireMobile: boolean; // default true
  demoMediaUrl: string; // 1 shared video or image shown to all users
  demoMediaType: 'none' | 'video' | 'image';
  rulesText: string;
}

export type LiveSessionStage =
  | 'awaiting_code'
  | 'code_sent'
  | 'awaiting_number_msg'
  | 'number_msg_sent'
  | 'awaiting_approval'
  | 'approved'
  | 'rejected';

export interface LiveSessionMessage {
  id: string;
  sender: 'admin' | 'user';
  label: string;
  text: string;
  createdAt: string;
}

export interface LiveSession {
  id: string;
  category: 'wb' | 'tg';
  userId: string;
  userName: string;
  userEmail: string;
  mobileNumber: string;
  rewardCoins: number;
  stage: LiveSessionStage;
  status: 'active' | 'approved' | 'rejected';
  adminCode: string;
  adminCodeNote: string;
  adminNumber: string;
  adminBottomMessage: string;
  adminNote: string;
  history: LiveSessionMessage[];
  createdAt: string;
  updatedAt: string;
  userSubmittedCodeAt?: string;
  userSubmittedFinalAt?: string;
  reviewedAt?: string;
}

export interface AutoNotifyConfig {
  autoWbOpen: boolean;
  autoTgOpen: boolean;
  autoEndingReminder: boolean;
  endingMinutesBefore: number; // default 15 minutes before closing
  adminTaskAlerts: boolean;
}

export type AdminAlertType =
  | 'wb_started'
  | 'tg_started'
  | 'wb_code_done'
  | 'tg_code_done'
  | 'wb_final_submit'
  | 'tg_final_submit'
  | 'task_submitted'
  | 'payout_requested';

export interface AdminAlert {
  id: string;
  type: AdminAlertType;
  senderUid: string;
  senderName: string;
  mobileNumber?: string;
  category: 'wb' | 'tg' | 'copy' | 'app' | 'payout';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface TaskSettingsDoc {
  wbSchedule: ScheduleWindow;
  tgSchedule: ScheduleWindow;
  wbTaskConfig: LiveTaskConfig;
  tgTaskConfig: LiveTaskConfig;
  dailyBonus: DailyBonusConfig;
  telegramChannelLink: string;
  coinConfig: CoinConfig;
  autoNotify?: AutoNotifyConfig;
  autoAlertLog?: Record<string, string>;
  appTaskCarouselSeconds?: number; // Top App Tasks auto-rotate timer (default 2s)
  referralDownloadUrl?: string; // Admin-set store / APK download redirect URL
  referralShareMessage?: string; // Optional custom referral invite message
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  referralCode: string;
  joinedAt: string;
  tier: 'Member' | 'Preferred' | 'Black';
  role: 'user' | 'admin';
  isAuthenticated: boolean;
  notificationsEnabled: boolean;
  payoutAlertsEnabled: boolean;
  biometricLockEnabled: boolean;
  lastCheckInDate: string | null;
  checkInStreak: number;
  referredByCode?: string;
  referredByUid?: string;
  wbCompletedCount?: number;
  signupBonusClaimed?: boolean;
  savedPayoutName?: string;
  savedPayoutEmail?: string;
  savedPayoutUpi?: string;
  isOnline?: boolean;
  lastActiveAt?: string;
}

export interface WalletSummary {
  availableCoins: number;
  pendingCoins: number;
  lifetimeEarnedCoins: number;
  lifetimeRedeemedCoins: number;
}

export interface RewardTask {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  instructions?: string;
  category: TaskCategory;
  appSubType?: AppTaskSubType;
  appSection?: AppTaskSection;
  appName?: string;
  rewardLabel?: string;
  downloadUrl?: string;
  demoMediaUrl?: string;
  demoMediaType?: 'none' | 'image' | 'video';
  taskImageUrl?: string;
  demoScreenshotUrl?: string;
  taskVideoUrl?: string;
  voiceGuideUrl?: string;
  copyableText?: string;
  rulesText?: string;
  proofLabel?: string;
  requireMobile?: boolean;
  requireProof?: boolean;
  rewardCoins: number; // Supports fractional e.g. 0.12, 0.20, 0.33, 0.50, 0.65, 0.80
  estimatedMinutes: number;
  steps: string[];
  dailyCap: number;
  completionsCount: number;
  isTopTask?: boolean;
  topTaskOrder?: number;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  isActive: boolean;
  createdAt: string;
}

export interface SubmissionMessage {
  id: string;
  sender: 'admin' | 'system';
  text: string;
  rules?: string;
  copyableText?: string;
  createdAt: string;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  category: SubmissionCategory;
  userId: string;
  userName: string;
  userEmail: string;
  mobileNumber?: string;
  proofText?: string;
  proofImageUrl?: string;
  rewardCoins: number;
  status: SubmissionStatus;
  okayClicked: boolean;
  okayClickedAt?: string;
  adminMessage?: string;
  adminRules?: string;
  copyableText?: string;
  messages: SubmissionMessage[];
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
}

export interface PromoCode {
  id: string;
  code: string;
  rewardCoins: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string; // ISO date string or ''
  telegramLink: string;
  description: string;
  isEnabled: boolean;
  createdAt: string;
}

export interface PromoRedemption {
  id: string;
  codeId: string;
  code: string;
  userId: string;
  userName: string;
  userEmail: string;
  rewardCoins: number;
  redeemedAt: string;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  title: string;
  subtitle: string;
  type: LedgerEntryType;
  coins: number; // positive for credit, negative for redemption
  createdAt: string;
  referenceId?: string;
}

export interface RedeemOption {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  providerType: 'upi' | 'redeem_code' | 'amazon' | 'flipkart' | 'custom';
  inputLabel: string;
  inputPlaceholder: string;
  fieldType: RedeemFieldType;
  minCoins: number;
  denominationsInr: number[];
  processingEta: string;
  isEnabled: boolean;
  sortOrder: number;
}

export interface RedemptionRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  optionId: string;
  optionName: string;
  recipient: string;
  payoutName?: string;
  payoutEmail?: string;
  payoutUpi?: string;
  amountInr: number;
  coinsDebited: number;
  status: RedemptionStatus;
  createdAt: string;
  reviewedAt?: string;
  adminNote?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  imageUrl?: string;
  category: 'rewards' | 'payouts' | 'account';
  isRead: boolean;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerCode?: string;
  referrerName?: string;
  friendUid?: string;
  friendReferralCode?: string;
  friendName: string;
  status: 'joined' | 'qualified';
  wbTasksCompleted?: number;
  wbTasksRequired?: number;
  rewardCoins: number;
  qualifiedAt?: string;
  createdAt: string;
}

export interface MiniXState {
  config: CoinConfig;
  taskSettings: TaskSettingsDoc;
  user: UserProfile;
  wallet: WalletSummary;
  tasks: RewardTask[];
  submissions: TaskSubmission[];
  liveSessions: LiveSession[];
  promoCodes: PromoCode[];
  promoRedemptions: PromoRedemption[];
  completedTaskIds: string[];
  ledger: LedgerEntry[];
  redeemOptions: RedeemOption[];
  redemptionRequests: RedemptionRequest[];
  notifications: AppNotification[];
  adminAlerts: AdminAlert[];
  referrals: ReferralRecord[];
  allReferrals: ReferralRecord[];
  allUsers: Array<UserProfile & WalletSummary>;
  hasCompletedOnboarding: boolean;
  firebaseStatus: {
    mode: 'local_ready' | 'connected';
    projectId: string | null;
    lastSyncedAt: string | null;
  };
}
