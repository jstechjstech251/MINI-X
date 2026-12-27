import { createInitialMiniXState } from '../data/seedConfig';
import { addCoins, inrToCoins, subtractCoins } from './currency';
import type {
  AppNotification,
  LedgerEntry,
  MiniXState,
  RedeemOption,
  RedemptionRequest,
  RewardTask,
} from '../types/models';

const STORAGE_KEY = 'minix_app_state_v1';

/**
 * Firebase-ready repository interface.
 * Swap this implementation for Firestore + Firebase Auth SDK calls in Stage 2
 * without modifying any UI screen or reusable component.
 */
export interface MiniXRepository {
  load(): MiniXState;
  save(state: MiniXState): void;
  reset(): MiniXState;
}

class LocalMiniXRepository implements MiniXRepository {
  load(): MiniXState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialMiniXState();
      const parsed = JSON.parse(raw) as Partial<MiniXState>;
      const fallback = createInitialMiniXState();
      return {
        ...fallback,
        ...parsed,
        config: { ...fallback.config, ...(parsed.config ?? {}) },
        user: { ...fallback.user, ...(parsed.user ?? {}) },
        wallet: { ...fallback.wallet, ...(parsed.wallet ?? {}) },
        firebaseStatus: { ...fallback.firebaseStatus, ...(parsed.firebaseStatus ?? {}) },
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
        completedTaskIds: Array.isArray(parsed.completedTaskIds) ? parsed.completedTaskIds : [],
        ledger: Array.isArray(parsed.ledger) ? parsed.ledger : [],
        redeemOptions: Array.isArray(parsed.redeemOptions)
          ? parsed.redeemOptions
          : fallback.redeemOptions,
        redemptionRequests: Array.isArray(parsed.redemptionRequests)
          ? parsed.redemptionRequests
          : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
      };
    } catch {
      return createInitialMiniXState();
    }
  }

  save(state: MiniXState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy mode errors gracefully
    }
  }

  reset(): MiniXState {
    const fresh = createInitialMiniXState();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    return fresh;
  }
}

export const miniXRepository: MiniXRepository = new LocalMiniXRepository();

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function applyDailyCheckIn(state: MiniXState): MiniXState {
  const today = new Date().toISOString().slice(0, 10);
  if (state.user.lastCheckInDate === today) return state;

  const reward = state.config.dailyCheckInReward;
  const entry: LedgerEntry = {
    id: makeId('led'),
    userId: state.user.uid,
    title: 'Daily Check-In',
    subtitle: `Streak day ${state.user.checkInStreak + 1}`,
    type: 'earned',
    coins: reward,
    createdAt: new Date().toISOString(),
  };

  const notification: AppNotification = {
    id: makeId('ntf'),
    userId: state.user.uid,
    title: 'Daily Check-In Credited',
    message: `${reward.toFixed(2)} coins added to your available balance.`,
    category: 'rewards',
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    user: {
      ...state.user,
      lastCheckInDate: today,
      checkInStreak: state.user.checkInStreak + 1,
    },
    wallet: {
      ...state.wallet,
      availableCoins: addCoins(state.wallet.availableCoins, reward),
      lifetimeEarnedCoins: addCoins(state.wallet.lifetimeEarnedCoins, reward),
    },
    ledger: [entry, ...state.ledger],
    notifications: [notification, ...state.notifications],
  };
}

export function applyTaskCompletion(state: MiniXState, task: RewardTask): MiniXState {
  const entry: LedgerEntry = {
    id: makeId('led'),
    userId: state.user.uid,
    title: task.title,
    subtitle: `${task.category.charAt(0).toUpperCase() + task.category.slice(1)} reward`,
    type: 'earned',
    coins: task.rewardCoins,
    createdAt: new Date().toISOString(),
    referenceId: task.id,
  };

  const notification: AppNotification = {
    id: makeId('ntf'),
    userId: state.user.uid,
    title: 'Task Reward Added',
    message: `${task.rewardCoins.toFixed(2)} coins credited for "${task.title}".`,
    category: 'rewards',
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    completedTaskIds: state.completedTaskIds.includes(task.id)
      ? state.completedTaskIds
      : [...state.completedTaskIds, task.id],
    tasks: state.tasks.map((item) =>
      item.id === task.id
        ? { ...item, completionsCount: item.completionsCount + 1 }
        : item,
    ),
    wallet: {
      ...state.wallet,
      availableCoins: addCoins(state.wallet.availableCoins, task.rewardCoins),
      lifetimeEarnedCoins: addCoins(state.wallet.lifetimeEarnedCoins, task.rewardCoins),
    },
    ledger: [entry, ...state.ledger],
    notifications: [notification, ...state.notifications],
  };
}

export function applyRedemptionSubmission(
  state: MiniXState,
  option: RedeemOption,
  amountInr: number,
  recipient: string,
): { nextState: MiniXState; request?: RedemptionRequest; error?: string } {
  const requiredCoins = inrToCoins(amountInr, state.config.coinsPerInr);
  if (requiredCoins < option.minCoins) {
    return {
      nextState: state,
      error: `Minimum redemption for ${option.shortLabel} is ${option.minCoins.toFixed(2)} coins.`,
    };
  }
  if (state.wallet.availableCoins < requiredCoins) {
    return {
      nextState: state,
      error: `Insufficient balance. You need ${subtractCoins(requiredCoins, state.wallet.availableCoins).toFixed(2)} more coins.`,
    };
  }

  const request: RedemptionRequest = {
    id: makeId('rdm'),
    userId: state.user.uid,
    userName: state.user.displayName,
    userEmail: state.user.email,
    optionId: option.id,
    optionName: option.shortLabel,
    recipient: recipient.trim(),
    amountInr,
    coinsDebited: requiredCoins,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  const entry: LedgerEntry = {
    id: makeId('led'),
    userId: state.user.uid,
    title: `${option.shortLabel} Redemption`,
    subtitle: `To ${recipient.trim()} · Pending review`,
    type: 'redeemed',
    coins: -requiredCoins,
    createdAt: new Date().toISOString(),
    referenceId: request.id,
  };

  const notification: AppNotification = {
    id: makeId('ntf'),
    userId: state.user.uid,
    title: 'Redemption Submitted',
    message: `₹${amountInr.toFixed(2)} ${option.shortLabel} request queued (${requiredCoins.toFixed(2)} coins).`,
    category: 'payouts',
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  return {
    request,
    nextState: {
      ...state,
      wallet: {
        ...state.wallet,
        availableCoins: subtractCoins(state.wallet.availableCoins, requiredCoins),
        lifetimeRedeemedCoins: addCoins(state.wallet.lifetimeRedeemedCoins, requiredCoins),
      },
      ledger: [entry, ...state.ledger],
      redemptionRequests: [request, ...state.redemptionRequests],
      notifications: [notification, ...state.notifications],
    },
  };
}

export function applyAdminPayoutDecision(
  state: MiniXState,
  requestId: string,
  status: 'approved' | 'rejected',
  adminNote: string,
): MiniXState {
  const target = state.redemptionRequests.find((r) => r.id === requestId);
  if (!target || target.status !== 'pending') return state;

  const updatedRequests = state.redemptionRequests.map((req) =>
    req.id === requestId
      ? {
          ...req,
          status,
          adminNote: adminNote.trim() || undefined,
          reviewedAt: new Date().toISOString(),
        }
      : req,
  );

  const refundNeeded = status === 'rejected';
  const wallet = refundNeeded
    ? {
        ...state.wallet,
        availableCoins: addCoins(state.wallet.availableCoins, target.coinsDebited),
        lifetimeRedeemedCoins: subtractCoins(
          state.wallet.lifetimeRedeemedCoins,
          target.coinsDebited,
        ),
      }
    : state.wallet;

  const ledger: LedgerEntry[] = refundNeeded
    ? [
        {
          id: makeId('led'),
          userId: target.userId,
          title: `${target.optionName} Refund`,
          subtitle: adminNote.trim() || 'Request rejected by admin',
          type: 'bonus',
          coins: target.coinsDebited,
          createdAt: new Date().toISOString(),
          referenceId: target.id,
        },
        ...state.ledger,
      ]
    : state.ledger;

  const notification: AppNotification = {
    id: makeId('ntf'),
    userId: target.userId,
    title: status === 'approved' ? 'Payout Approved' : 'Redemption Refunded',
    message:
      status === 'approved'
        ? `Your ₹${target.amountInr.toFixed(2)} ${target.optionName} request has been approved.`
        : `₹${target.amountInr.toFixed(2)} ${target.optionName} was refunded (${target.coinsDebited.toFixed(2)} coins returned).`,
    category: 'payouts',
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    wallet,
    ledger,
    redemptionRequests: updatedRequests,
    notifications: [notification, ...state.notifications],
  };
}
