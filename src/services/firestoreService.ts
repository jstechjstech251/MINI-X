import type { User } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, isAuthorizedAdminEmail, storage } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { addCoins, roundCoins, subtractCoins } from './currency';
import { getTodayIstKey } from './schedule';
import {
  DEFAULT_REDEEM_OPTIONS,
  DEFAULT_SEED_TASKS,
  DEFAULT_TASK_SETTINGS,
} from '../data/seedConfig';
import type {
  AdminAlert,
  AdminAlertType,
  PromoCode,
  RedeemOption,
  RedemptionRequest,
  RewardTask,
  SubmissionCategory,
  SubmissionMessage,
  TaskSettingsDoc,
  TaskSubmission,
} from '../types/models';

export const REFERRAL_REQUIRED_WB_TASKS = 5;

export function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function makeDocId(prefix: string): string {
  return sanitizeId(`${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
}

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

/**
 * Ensures authenticated user profile exists in Firestore with honest 0.00 initial balances.
 */
export async function ensureUserDocument(firebaseUser: User): Promise<void> {
  const path = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(userRef);
    const isAdmin = isAuthorizedAdminEmail(firebaseUser.email);
    if (!snap.exists()) {
      const codeBase = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'MEMBER')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 6);
      const uidSuffix = firebaseUser.uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 3);
      let referralCode = `MX-${codeBase}`;
      const existingCodeSnap = await getDoc(doc(db, 'referral_codes', referralCode));
      if (existingCodeSnap.exists() && existingCodeSnap.data().ownerUid !== firebaseUser.uid) {
        referralCode = `MX-${codeBase}${uidSuffix}`;
      }
      const displayName =
        firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'MINI X Member';
      const now = new Date().toISOString();
      await setDoc(userRef, {
        uid: firebaseUser.uid,
        displayName,
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || '',
        referralCode,
        referredByCode: '',
        referredByUid: '',
        wbCompletedCount: 0,
        signupBonusClaimed: true,
        role: 'user', // Strictly 'user' on creation per Firestore rules; admin access checked by verified email
        tier: isAdmin ? 'Black' : 'Member',
        availableCoins: 1,
        pendingCoins: 0,
        lifetimeEarnedCoins: 1,
        lifetimeRedeemedCoins: 0,
        lastCheckInDate: '',
        checkInStreak: 0,
        notificationsEnabled: true,
        payoutAlertsEnabled: true,
        biometricLockEnabled: false,
        savedPayoutName: displayName,
        savedPayoutEmail: firebaseUser.email || '',
        savedPayoutUpi: '',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'referral_codes', referralCode), {
        code: referralCode,
        ownerUid: firebaseUser.uid,
        ownerName: displayName,
        createdAt: now,
      });
      await setDoc(doc(db, 'users', firebaseUser.uid, 'ledger', 'signup_bonus'), {
        id: 'signup_bonus',
        userId: firebaseUser.uid,
        title: 'Welcome Sign-Up Bonus',
        subtitle: 'New member welcome reward',
        type: 'bonus',
        coins: 1,
        createdAt: now,
      });
      await setDoc(doc(db, 'users', firebaseUser.uid, 'notifications', 'signup_bonus'), {
        id: 'signup_bonus',
        userId: firebaseUser.uid,
        title: 'Welcome Bonus Credited! (+1.00)',
        message: 'Welcome to MINI X! +1.00 coin sign-up bonus has been added to your wallet.',
        category: 'rewards',
        isRead: false,
        createdAt: now,
      });
    } else {
      const data = snap.data();
      const existingCode = String(data.referralCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');
      if (existingCode) {
        const regRef = doc(db, 'referral_codes', existingCode);
        const regSnap = await getDoc(regRef);
        if (!regSnap.exists()) {
          await setDoc(regRef, {
            code: existingCode,
            ownerUid: firebaseUser.uid,
            ownerName: data.displayName || firebaseUser.displayName || 'MINI X Member',
            createdAt: new Date().toISOString(),
          });
        }
      }
      if (firebaseUser.displayName || firebaseUser.photoURL) {
        await updateDoc(userRef, {
          displayName: firebaseUser.displayName || data.displayName || 'MINI X Member',
          photoURL: firebaseUser.photoURL || data.photoURL || '',
          updatedAt: new Date().toISOString(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Allows the authorized admin to initialize starter settings, redeem options, and starter tasks once.
 */
export async function initializeAdminDefaults(): Promise<void> {
  const settingsRef = doc(db, 'settings', 'task_config');
  try {
    const snap = await getDoc(settingsRef);
    if (!snap.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_TASK_SETTINGS,
        updatedAt: new Date().toISOString(),
      });
    }
    for (const option of DEFAULT_REDEEM_OPTIONS) {
      const optRef = doc(db, 'redeem_options', option.id);
      const optSnap = await getDoc(optRef);
      if (!optSnap.exists()) {
        await setDoc(optRef, option);
      }
    }
    for (const task of DEFAULT_SEED_TASKS) {
      const taskRef = doc(db, 'tasks', task.id);
      const taskSnap = await getDoc(taskRef);
      if (!taskSnap.exists()) {
        await setDoc(taskRef, task);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/task_config');
  }
}

export async function updateUserPreference(
  uid: string,
  key: 'notificationsEnabled' | 'payoutAlertsEnabled' | 'biometricLockEnabled',
  value: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserDisplayName(uid: string, displayName: string): Promise<void> {
  const clean = displayName.trim().slice(0, 60);
  if (!clean) throw new Error('Display name cannot be empty.');
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clean,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPayoutDetails(
  uid: string,
  details: { name: string; email: string; upi: string },
): Promise<void> {
  const cleanName = details.name.trim().slice(0, 80);
  const cleanEmail = details.email.trim().slice(0, 180);
  const cleanUpi = details.upi.trim().slice(0, 100);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      savedPayoutName: cleanName,
      savedPayoutEmail: cleanEmail,
      savedPayoutUpi: cleanUpi,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPresence(uid: string, isOnline: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      isOnline,
      lastActiveAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal background heartbeat
  }
}

export async function adminSendNotification(params: {
  recipientIds: string[];
  title: string;
  message: string;
  imageUrl?: string;
  category: 'rewards' | 'payouts' | 'account';
}): Promise<number> {
  const cleanTitle = params.title.trim().slice(0, 100);
  const cleanMsg = params.message.trim().slice(0, 500);
  const rawImg = (params.imageUrl || '').trim();
  const isSafeDataImg =
    rawImg.length <= 180_000 &&
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(rawImg);
  const cleanImageUrl = /^https?:\/\//i.test(rawImg)
    ? rawImg.slice(0, 500)
    : isSafeDataImg
      ? rawImg
      : '';
  if (!cleanTitle || !cleanMsg) {
    throw new Error('Title and message are required.');
  }
  const uniqueIds = Array.from(new Set(params.recipientIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('No recipient selected.');
  }

  const now = new Date().toISOString();
  const chunkSize = 400;
  let sentCount = 0;

  try {
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const chunk = uniqueIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const uid of chunk) {
        const notifId = makeDocId('adm');
        const payload: Record<string, unknown> = {
          id: notifId,
          userId: uid,
          title: cleanTitle,
          message: cleanMsg,
          category: params.category,
          isRead: false,
          createdAt: now,
        };
        if (cleanImageUrl) payload.imageUrl = cleanImageUrl;
        batch.set(doc(db, 'users', uid, 'notifications', notifId), payload);
      }
      await batch.commit();
      sentCount += chunk.length;
    }
    return sentCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'users/notifications');
  }
}

export async function applyReferralCodeTransaction(params: {
  rawCode: string;
  user: { uid: string; displayName: string; ownReferralCode: string };
  rewardCoins: number;
}): Promise<{ referrerName: string; code: string }> {
  const cleanCode = params.rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
  if (!cleanCode || cleanCode.length < 3) {
    throw new Error('Please enter a valid referral code.');
  }
  if (cleanCode === params.user.ownReferralCode.trim().toUpperCase()) {
    throw new Error('You cannot use your own referral code.');
  }

  const codeRef = doc(db, 'referral_codes', cleanCode);
  const referralRef = doc(db, 'referrals', params.user.uid);
  const userRef = doc(db, 'users', params.user.uid);

  try {
    return await runTransaction(db, async (tx) => {
      const codeSnap = await tx.get(codeRef);
      if (!codeSnap.exists()) {
        throw new Error('Referral code not found. Please check and try again.');
      }
      const codeData = codeSnap.data() as {
        code: string;
        ownerUid: string;
        ownerName?: string;
      };
      if (codeData.ownerUid === params.user.uid) {
        throw new Error('You cannot use your own referral code.');
      }

      const existingRefSnap = await tx.get(referralRef);
      if (existingRefSnap.exists()) {
        throw new Error('You have already applied a referral code.');
      }

      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('User profile not found.');
      }
      if (userSnap.data().referredByCode) {
        throw new Error('You have already applied a referral code.');
      }

      const now = new Date().toISOString();
      const referrerName = codeData.ownerName || 'MINI X Member';
      const safeBonus = Math.min(50, Math.max(0, roundCoins(params.rewardCoins)));

      const safeFriendCode = params.user.ownReferralCode
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 40);

      tx.set(referralRef, {
        id: params.user.uid,
        referrerUid: codeData.ownerUid,
        referrerCode: cleanCode,
        referrerName,
        friendUid: params.user.uid,
        friendReferralCode: safeFriendCode,
        friendName: params.user.displayName || 'MINI X Member',
        status: 'joined',
        wbTasksCompleted: 0,
        wbTasksRequired: REFERRAL_REQUIRED_WB_TASKS,
        rewardCoins: safeBonus,
        createdAt: now,
      });

      tx.update(userRef, {
        referredByCode: cleanCode,
        referredByUid: codeData.ownerUid,
        updatedAt: now,
      });

      const notifId = makeDocId('ntf');
      tx.set(doc(db, 'users', params.user.uid, 'notifications', notifId), {
        id: notifId,
        userId: params.user.uid,
        title: 'Referral Code Applied',
        message: `You joined using ${referrerName}'s code (${cleanCode}). Complete ${REFERRAL_REQUIRED_WB_TASKS} approved WB tasks to unlock your friend's referral reward!`,
        category: 'account',
        isRead: false,
        createdAt: now,
      });

      return { referrerName, code: cleanCode };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('referral code') ||
        error.message.includes('not found') ||
        error.message.includes('already applied') ||
        error.message.includes('own referral'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `referrals/${params.user.uid}`);
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Non-fatal real-time alert written to /admin_alerts for the authorized Admin's mobile screen.
 */
export async function createAdminAlert(params: {
  type: AdminAlertType;
  senderUid: string;
  senderName: string;
  mobileNumber?: string;
  category: 'wb' | 'tg' | 'copy' | 'app' | 'payout';
  title: string;
  message: string;
}): Promise<void> {
  try {
    const alertId = makeDocId('alt');
    const payload: AdminAlert = {
      id: alertId,
      type: params.type,
      senderUid: params.senderUid,
      senderName: (params.senderName || 'MINI X Member').slice(0, 80),
      mobileNumber: (params.mobileNumber || '').trim().slice(0, 20),
      category: params.category,
      title: params.title.trim().slice(0, 140),
      message: params.message.trim().slice(0, 500),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'admin_alerts', alertId), payload);
  } catch {
    // Non-fatal: alert delivery must never block user task/payout submission
  }
}

export async function markAdminAlertRead(alertId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'admin_alerts', alertId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admin_alerts/${alertId}`);
  }
}

export async function markAllAdminAlertsRead(alertIds: string[]): Promise<void> {
  if (alertIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of alertIds.slice(0, 200)) {
      batch.update(doc(db, 'admin_alerts', id), { isRead: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'admin_alerts');
  }
}

export async function savePushTokenDoc(params: {
  uid: string;
  email: string;
  isAdmin: boolean;
  fcmToken: string;
  permission: NotificationPermission | 'unsupported';
  platform: 'android' | 'ios' | 'web';
}): Promise<void> {
  const tokenId = sanitizeId(params.uid);
  await setDoc(
    doc(db, 'push_tokens', tokenId),
    {
      uid: params.uid,
      email: params.email.slice(0, 180),
      isAdmin: params.isAdmin,
      fcmToken: params.fcmToken,
      permission: params.permission,
      platform: params.platform,
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

export async function recordAutoAlertSent(alertKey: string): Promise<void> {
  const safeKey = alertKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  try {
    await updateDoc(doc(db, 'settings', 'task_config'), {
      [`autoAlertLog.${safeKey}`]: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Best-effort dedup marker
  }
}

export async function uploadTaskMedia(file: File, folder = 'task_media'): Promise<string> {
  const cleanName = (file.name || `media_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `${folder}/${Date.now()}_${cleanName}`);
  const metadata = file.type ? { contentType: file.type } : undefined;
  try {
    await uploadBytes(storageRef, file, metadata);
    return await getDownloadURL(storageRef);
  } catch (err) {
    const code =
      typeof err === 'object' && err && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (
      code === 'storage/unknown' ||
      code === 'storage/bucket-not-found' ||
      code === 'storage/project-not-found'
    ) {
      throw new Error(
        'Firebase Storage abhi enable nahi hai. Firebase Console → Storage → Get Started click karke Rules publish karein (ya direct HTTPS URL paste karein).',
      );
    }
    if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
      throw new Error(
        'Firebase Storage upload permission denied. Console → Storage → Rules me admin email allow karein ya HTTPS URL paste karein.',
      );
    }
    if (code === 'storage/quota-exceeded') {
      throw new Error('Firebase Storage quota full ho gaya hai. External HTTPS URL paste karein.');
    }
    if (code === 'storage/retry-limit-exceeded') {
      throw new Error('Upload timeout ho gaya. Internet check karke dobara try karein.');
    }
    throw new Error(
      err instanceof Error
        ? err.message
        : 'Media upload failed. Firebase Console → Storage check karein ya HTTPS URL paste karein.',
    );
  }
}

export async function saveHelpVideoDoc(
  category: 'wb' | 'tg',
  dataUrl: string,
  mimeType: string,
  sizeBytes: number,
): Promise<string> {
  const docId = `${category}_help_video`;
  try {
    await setDoc(doc(db, 'settings', docId), {
      id: docId,
      category,
      dataUrl,
      mimeType,
      sizeBytes,
      updatedAt: new Date().toISOString(),
    });
    return `firestore-doc:${docId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `settings/${docId}`);
  }
}

export async function loadHelpVideoDoc(docId: string): Promise<string> {
  const safeId = sanitizeId(docId);
  if (!safeId) return '';
  try {
    const snap = await getDoc(doc(db, 'settings', safeId));
    if (!snap.exists()) return '';
    const d = snap.data() as { dataUrl?: unknown };
    return typeof d.dataUrl === 'string' ? d.dataUrl : '';
  } catch {
    return '';
  }
}

/**
 * Atomic Daily Bonus claim preventing multiple claims on the same IST day.
 */
export async function claimDailyBonusTransaction(
  uid: string,
  settings: TaskSettingsDoc,
): Promise<{ rewardCoins: number; nextStreak: number }> {
  const today = getTodayIstKey();
  const userRef = doc(db, 'users', uid);
  const rewards = settings.dailyBonus.rewards.length > 0
    ? settings.dailyBonus.rewards
    : [0.12, 0.15, 0.20, 0.25, 0.30, 0.40, 0.65];

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('User profile not found.');
      const data = snap.data();
      if (data.lastCheckInDate === today) {
        throw new Error('Daily Bonus already claimed today. Come back tomorrow!');
      }

      const prevDate = typeof data.lastCheckInDate === 'string' ? data.lastCheckInDate : '';
      let currentStreak = Number(data.checkInStreak || 0);
      if (settings.dailyBonus.streakResetEnabled && prevDate) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = getTodayIstKey(yesterday);
        if (prevDate !== yesterdayKey) {
          currentStreak = 0;
        }
      }

      const nextStreak = currentStreak + 1;
      const dayIndex = (nextStreak - 1) % rewards.length;
      const rewardCoins = roundCoins(Number(rewards[dayIndex] ?? 0.12));
      const now = new Date().toISOString();

      tx.update(userRef, {
        availableCoins: addCoins(Number(data.availableCoins || 0), rewardCoins),
        lifetimeEarnedCoins: addCoins(Number(data.lifetimeEarnedCoins || 0), rewardCoins),
        lastCheckInDate: today,
        checkInStreak: nextStreak,
        updatedAt: now,
      });

      const ledgerId = makeDocId('daily');
      tx.set(doc(db, 'users', uid, 'ledger', ledgerId), {
        id: ledgerId,
        userId: uid,
        title: `Daily Bonus · Day ${dayIndex + 1}`,
        subtitle: `Streak day ${nextStreak}`,
        type: 'earned',
        coins: rewardCoins,
        createdAt: now,
      });

      const notifId = makeDocId('ntf');
      tx.set(doc(db, 'users', uid, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title: 'Daily Bonus Credited',
        message: `+${rewardCoins.toFixed(2)} coins added to your wallet.`,
        category: 'rewards',
        isRead: false,
        createdAt: now,
      });

      return { rewardCoins, nextStreak };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already claimed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

/**
 * Submit a WB, TG, Copy, or App task for live Admin approval.
 * Deterministic doc ID prevents duplicate pending/approved claims for the same task.
 */
export async function submitTaskForApproval(params: {
  task: RewardTask;
  user: { uid: string; displayName: string; email: string };
  mobileNumber?: string;
  proofText?: string;
  proofImageUrl?: string;
}): Promise<string> {
  const { task, user, mobileNumber, proofText, proofImageUrl } = params;
  const submissionId = sanitizeId(`${task.id}__${user.uid}`);
  const subRef = doc(db, 'task_submissions', submissionId);
  const now = new Date().toISOString();

  let opType: OperationType = OperationType.CREATE;
  try {
    const existing = await getDoc(subRef);
    const isRejectedRetry = existing.exists() && existing.data().status === 'rejected';
    if (existing.exists() && !isRejectedRetry) {
      const status = existing.data().status;
      if (status === 'pending') {
        throw new Error('This task is already submitted and under review.');
      }
      if (status === 'approved') {
        throw new Error('You have already completed and received coins for this task.');
      }
      throw new Error('This submission was already reviewed.');
    }

    const rawProofImg = (proofImageUrl || '').trim();
    const safeProofImg =
      /^https?:\/\//i.test(rawProofImg)
        ? rawProofImg.slice(0, 500)
        : rawProofImg.length <= 180_000 &&
            /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(rawProofImg)
          ? rawProofImg
          : '';

    if (isRejectedRetry) {
      opType = OperationType.UPDATE;
      await updateDoc(subRef, {
        mobileNumber: mobileNumber?.trim() || '',
        proofText: proofText?.trim() || '',
        proofImageUrl: safeProofImg,
        rewardCoins: roundCoins(task.rewardCoins),
        status: 'pending',
        okayClicked: false,
        adminNote: '',
        adminMessage: '',
        adminRules: task.rulesText || '',
        copyableText: task.copyableText || '',
        messages: [],
        reviewedAt: '',
        createdAt: now,
        updatedAt: now,
      });
    } else {
      const payload: TaskSubmission = {
        id: submissionId,
        taskId: task.id,
        taskTitle: task.title,
        category: task.category as SubmissionCategory,
        userId: user.uid,
        userName: user.displayName,
        userEmail: user.email,
        mobileNumber: mobileNumber?.trim() || '',
        proofText: proofText?.trim() || '',
        ...(safeProofImg ? { proofImageUrl: safeProofImg } : {}),
        rewardCoins: roundCoins(task.rewardCoins),
        status: 'pending',
        okayClicked: false,
        adminMessage: '',
        adminRules: task.rulesText || '',
        copyableText: task.copyableText || '',
        messages: [],
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(subRef, payload);
    }

    void createAdminAlert({
      type: 'task_submitted',
      senderUid: user.uid,
      senderName: user.displayName,
      mobileNumber: mobileNumber?.trim() || '',
      category: (task.category as 'wb' | 'tg' | 'copy' | 'app') || 'copy',
      title: `${task.category.toUpperCase()} Task ${isRejectedRetry ? 'Re-Submitted' : 'Submitted'}`,
      message: `${user.displayName} ${isRejectedRetry ? 're-submitted' : 'submitted'} "${task.title}"${mobileNumber?.trim() ? ` · Mobile: ${mobileNumber.trim()}` : ''}.`,
    });
    return submissionId;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already submitted') ||
        error.message.includes('already completed') ||
        error.message.includes('already reviewed') ||
        error.message.includes('previously reviewed'))
    ) {
      throw error;
    }
    handleFirestoreError(error, opType, `task_submissions/${submissionId}`);
  }
}

/**
 * User clicks "Okay" below live admin instructions/combo.
 */
export async function markSubmissionOkayClicked(submissionId: string): Promise<void> {
  const now = new Date().toISOString();
  const path = `task_submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'task_submissions', submissionId), {
      okayClicked: true,
      okayClickedAt: now,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Admin sends live message, instructions/rules, and/or copyable text/combo directly to user's pending screen.
 */
export async function adminSendSubmissionMessage(params: {
  submissionId: string;
  userId: string;
  taskTitle: string;
  text: string;
  rules?: string;
  copyableText?: string;
}): Promise<void> {
  const { submissionId, userId, taskTitle, text, rules, copyableText } = params;
  const now = new Date().toISOString();
  const msg: SubmissionMessage = {
    id: makeDocId('msg'),
    sender: 'admin',
    text: text.trim(),
    ...(rules?.trim() ? { rules: rules.trim() } : {}),
    ...(copyableText?.trim() ? { copyableText: copyableText.trim() } : {}),
    createdAt: now,
  };

  try {
    const updatePayload: Record<string, unknown> = {
      adminMessage: text.trim(),
      messages: arrayUnion(msg),
      updatedAt: now,
    };
    if (rules !== undefined) updatePayload.adminRules = rules.trim();
    if (copyableText !== undefined) updatePayload.copyableText = copyableText.trim();

    await updateDoc(doc(db, 'task_submissions', submissionId), updatePayload);

    const notifId = makeDocId('ntf');
    await setDoc(doc(db, 'users', userId, 'notifications', notifId), {
      id: notifId,
      userId,
      title: `New instruction for ${taskTitle}`,
      message: text.trim() || 'Updated instructions or copyable text are now available.',
      category: 'rewards',
      isRead: false,
      createdAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `task_submissions/${submissionId}`);
  }
}

/**
 * Admin atomic approval/rejection transaction.
 * Credits exact fractional coins ONLY when status transitions pending -> approved.
 */
export async function adminDecideSubmission(params: {
  submissionId: string;
  decision: 'approved' | 'rejected';
  adminNote?: string;
}): Promise<void> {
  const { submissionId, decision, adminNote } = params;
  const subRef = doc(db, 'task_submissions', submissionId);

  try {
    await runTransaction(db, async (tx) => {
      const subSnap = await tx.get(subRef);
      if (!subSnap.exists()) throw new Error('Submission not found.');
      const sub = subSnap.data() as TaskSubmission;
      if (sub.status !== 'pending') {
        throw new Error(`Submission already ${sub.status}.`);
      }

      const userRef = doc(db, 'users', sub.userId);
      const taskRef = doc(db, 'tasks', sub.taskId);
      const referralRef = doc(db, 'referrals', sub.userId);
      const settingsRef = doc(db, 'settings', 'task_config');

      // ALL transaction reads MUST happen before any writes
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User document not found.');
      const taskSnap = decision === 'approved' ? await tx.get(taskRef) : null;
      const isWbApproval = decision === 'approved' && sub.category === 'wb';
      const referralSnap = isWbApproval ? await tx.get(referralRef) : null;
      const settingsSnap = isWbApproval ? await tx.get(settingsRef) : null;
      const refData =
        referralSnap && referralSnap.exists()
          ? (referralSnap.data() as {
              status?: string;
              referrerUid?: string;
              rewardCoins?: number;
              friendName?: string;
              friendReferralCode?: string;
              wbTasksRequired?: number;
            })
          : null;
      const needsReferrerCredit = Boolean(
        isWbApproval && refData && refData.status === 'joined' && refData.referrerUid,
      );
      const referrerRef = needsReferrerCredit
        ? doc(db, 'users', String(refData?.referrerUid))
        : null;
      const referrerSnap = referrerRef ? await tx.get(referrerRef) : null;

      const userData = userSnap.data();
      const now = new Date().toISOString();
      const rewardCoins = roundCoins(Number(sub.rewardCoins));

      tx.update(subRef, {
        status: decision,
        adminNote: adminNote?.trim() || '',
        reviewedAt: now,
        updatedAt: now,
      });

      if (decision === 'approved') {
        const nextWbCount =
          Number(userData.wbCompletedCount || 0) + (sub.category === 'wb' ? 1 : 0);
        const userPatch: Record<string, unknown> = {
          availableCoins: addCoins(Number(userData.availableCoins || 0), rewardCoins),
          lifetimeEarnedCoins: addCoins(Number(userData.lifetimeEarnedCoins || 0), rewardCoins),
          updatedAt: now,
        };
        if (sub.category === 'wb') {
          userPatch.wbCompletedCount = nextWbCount;
        }
        tx.update(userRef, userPatch);

        if (taskSnap?.exists()) {
          tx.update(taskRef, { completionsCount: increment(1) });
        }

        const ledgerId = makeDocId('task');
        tx.set(doc(db, 'users', sub.userId, 'ledger', ledgerId), {
          id: ledgerId,
          userId: sub.userId,
          title: sub.taskTitle,
          subtitle: `${sub.category.toUpperCase()} task approved`,
          type: 'earned',
          coins: rewardCoins,
          referenceId: submissionId,
          createdAt: now,
        });

        // Update referral WB progress & unlock bonus on 5th approved WB task
        if (isWbApproval && referralSnap?.exists() && refData && refData.status === 'joined') {
          const required = Number(refData.wbTasksRequired || REFERRAL_REQUIRED_WB_TASKS);
          if (nextWbCount >= required && referrerRef && referrerSnap?.exists()) {
            const liveBonusRaw = settingsSnap?.exists()
              ? Number(settingsSnap.data()?.coinConfig?.referralBonusCoins)
              : NaN;
            const bonusCoins = roundCoins(
              Math.min(
                50,
                Math.max(
                  0,
                  Number.isFinite(liveBonusRaw) ? liveBonusRaw : Number(refData.rewardCoins ?? 0.5),
                ),
              ),
            );
            tx.update(referralRef, {
              status: 'qualified',
              wbTasksCompleted: nextWbCount,
              wbTasksRequired: required,
              rewardCoins: bonusCoins,
              qualifiedAt: now,
            });
            if (bonusCoins > 0) {
              const rData = referrerSnap.data();
              tx.update(referrerRef, {
                availableCoins: addCoins(Number(rData.availableCoins || 0), bonusCoins),
                lifetimeEarnedCoins: addCoins(Number(rData.lifetimeEarnedCoins || 0), bonusCoins),
                updatedAt: now,
              });
              const rLedgerId = makeDocId('refb');
              tx.set(doc(db, 'users', String(refData.referrerUid), 'ledger', rLedgerId), {
                id: rLedgerId,
                userId: String(refData.referrerUid),
                title: 'Referral Bonus Approved',
                subtitle: `${refData.friendName || sub.userName}${refData.friendReferralCode ? ` (${refData.friendReferralCode})` : ''} completed ${required} WB tasks`,
                type: 'bonus',
                coins: bonusCoins,
                referenceId: sub.userId,
                createdAt: now,
              });
              const rNotifId = makeDocId('ntf');
              tx.set(doc(db, 'users', String(refData.referrerUid), 'notifications', rNotifId), {
                id: rNotifId,
                userId: String(refData.referrerUid),
                title: `Referral Approved! (+${bonusCoins.toFixed(2)})`,
                message: `${refData.friendName || sub.userName}${refData.friendReferralCode ? ` (${refData.friendReferralCode})` : ''} completed ${required} WB tasks. +${bonusCoins.toFixed(2)} coins credited!`,
                category: 'rewards',
                isRead: false,
                createdAt: now,
              });
            }
          } else {
            tx.update(referralRef, {
              wbTasksCompleted: nextWbCount,
              wbTasksRequired: required,
            });
          }
        }
      }

      const notifId = makeDocId('ntf');
      tx.set(doc(db, 'users', sub.userId, 'notifications', notifId), {
        id: notifId,
        userId: sub.userId,
        title: decision === 'approved' ? 'Task Approved' : 'Task Rejected',
        message:
          decision === 'approved'
            ? `+${rewardCoins.toFixed(2)} coins credited for "${sub.taskTitle}".`
            : adminNote?.trim() || `"${sub.taskTitle}" could not be approved.`,
        category: 'rewards',
        isRead: false,
        createdAt: now,
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `task_submissions/${submissionId}`);
  }
}

/**
 * Atomic Promo Code redemption with expiry, usage limit, and duplicate claim protection.
 */
export async function redeemPromoCodeTransaction(params: {
  rawCode: string;
  user: { uid: string; displayName: string; email: string };
}): Promise<{ rewardCoins: number; code: string }> {
  const codeId = normalizePromoCode(params.rawCode);
  if (!codeId) throw new Error('Please enter a valid promo code.');

  const codeRef = doc(db, 'promo_codes', codeId);
  const redemptionId = sanitizeId(`${codeId}__${params.user.uid}`);
  const redemptionRef = doc(db, 'promo_redemptions', redemptionId);
  const userRef = doc(db, 'users', params.user.uid);

  try {
    return await runTransaction(db, async (tx) => {
      const codeSnap = await tx.get(codeRef);
      if (!codeSnap.exists()) throw new Error('Invalid promo code. Please check and try again.');

      const promo = codeSnap.data() as PromoCode;
      if (!promo.isEnabled) throw new Error('This promo code is currently disabled.');

      if (promo.expiresAt) {
        const expiryTime = new Date(promo.expiresAt).getTime();
        if (!Number.isNaN(expiryTime) && Date.now() > expiryTime) {
          throw new Error('This promo code has expired.');
        }
      }

      if (Number(promo.usedCount || 0) >= Number(promo.usageLimit || 0)) {
        throw new Error('This promo code has reached its maximum usage limit.');
      }

      const alreadySnap = await tx.get(redemptionRef);
      if (alreadySnap.exists()) {
        throw new Error('You have already redeemed this promo code.');
      }

      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');
      const userData = userSnap.data();

      const rewardCoins = roundCoins(Number(promo.rewardCoins));
      const now = new Date().toISOString();

      tx.update(codeRef, {
        usedCount: Number(promo.usedCount || 0) + 1,
        updatedAt: now,
      });

      tx.set(redemptionRef, {
        id: redemptionId,
        codeId,
        code: promo.code,
        userId: params.user.uid,
        userName: params.user.displayName,
        userEmail: params.user.email,
        rewardCoins,
        redeemedAt: now,
      });

      tx.update(userRef, {
        availableCoins: addCoins(Number(userData.availableCoins || 0), rewardCoins),
        lifetimeEarnedCoins: addCoins(Number(userData.lifetimeEarnedCoins || 0), rewardCoins),
        updatedAt: now,
      });

      const ledgerId = makeDocId('promo');
      tx.set(doc(db, 'users', params.user.uid, 'ledger', ledgerId), {
        id: ledgerId,
        userId: params.user.uid,
        title: `Promo Code: ${promo.code}`,
        subtitle: 'Verified promo redemption',
        type: 'bonus',
        coins: rewardCoins,
        referenceId: redemptionId,
        createdAt: now,
      });

      const notifId = makeDocId('ntf');
      tx.set(doc(db, 'users', params.user.uid, 'notifications', notifId), {
        id: notifId,
        userId: params.user.uid,
        title: 'Promo Code Redeemed',
        message: `+${rewardCoins.toFixed(2)} coins credited for code ${promo.code}.`,
        category: 'rewards',
        isRead: false,
        createdAt: now,
      });

      return { rewardCoins, code: promo.code };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Invalid promo') ||
        error.message.includes('disabled') ||
        error.message.includes('expired') ||
        error.message.includes('maximum usage') ||
        error.message.includes('already redeemed') ||
        error.message.includes('enter a valid'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `promo_codes/${codeId}`);
  }
}

/**
 * Atomic Redeem Request submission (debits exact coins, queues payout in Admin Panel).
 */
export async function submitRedemptionTransaction(params: {
  user: { uid: string; displayName: string; email: string };
  option: RedeemOption;
  amountInr: number;
  coinsPerInr: number;
  recipient: string;
  payoutName?: string;
  payoutEmail?: string;
  payoutUpi?: string;
}): Promise<RedemptionRequest> {
  const { user, option, amountInr, coinsPerInr, recipient, payoutName, payoutEmail, payoutUpi } = params;
  const requiredCoins = roundCoins(amountInr * coinsPerInr);
  const userRef = doc(db, 'users', user.uid);
  const requestId = makeDocId('rdm');
  const now = new Date().toISOString();

  try {
    const requestDoc = await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');
      const userData = userSnap.data();
      const available = roundCoins(Number(userData.availableCoins || 0));

      if (requiredCoins < option.minCoins) {
        throw new Error(`Minimum for ${option.shortLabel} is ${option.minCoins.toFixed(2)} coins.`);
      }
      if (available < requiredCoins) {
        throw new Error(
          `Insufficient balance. You need ${subtractCoins(requiredCoins, available).toFixed(2)} more coins.`,
        );
      }

      const cleanPayoutName = (payoutName || '').trim().slice(0, 80);
      const cleanPayoutEmail = (payoutEmail || '').trim().slice(0, 180);
      const cleanPayoutUpi = (payoutUpi || '').trim().slice(0, 100);

      const created: RedemptionRequest = {
        id: requestId,
        userId: user.uid,
        userName: user.displayName,
        userEmail: user.email,
        optionId: option.id,
        optionName: option.shortLabel,
        recipient: recipient.trim(),
        ...(cleanPayoutName ? { payoutName: cleanPayoutName } : {}),
        ...(cleanPayoutEmail ? { payoutEmail: cleanPayoutEmail } : {}),
        ...(cleanPayoutUpi ? { payoutUpi: cleanPayoutUpi } : {}),
        amountInr,
        coinsDebited: requiredCoins,
        status: 'pending',
        createdAt: now,
      };

      tx.update(userRef, {
        availableCoins: subtractCoins(available, requiredCoins),
        lifetimeRedeemedCoins: addCoins(Number(userData.lifetimeRedeemedCoins || 0), requiredCoins),
        updatedAt: now,
      });

      tx.set(doc(db, 'redemption_requests', requestId), created);

      const ledgerId = makeDocId('led');
      tx.set(doc(db, 'users', user.uid, 'ledger', ledgerId), {
        id: ledgerId,
        userId: user.uid,
        title: `${option.shortLabel} Redemption`,
        subtitle: `To ${recipient.trim()} · Pending`,
        type: 'redeemed',
        coins: -requiredCoins,
        referenceId: requestId,
        createdAt: now,
      });

      return created;
    });
    void createAdminAlert({
      type: 'payout_requested',
      senderUid: user.uid,
      senderName: user.displayName,
      category: 'payout',
      title: `New ₹${amountInr} Payout Request`,
      message: `${user.displayName} requested ₹${amountInr} via ${option.shortLabel} (${recipient.trim()}).`,
    });
    return requestDoc;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Minimum') || error.message.includes('Insufficient'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `redemption_requests/${requestId}`);
  }
}

export async function adminDecidePayout(
  requestId: string,
  decision: 'approved' | 'rejected',
  adminNote: string,
): Promise<void> {
  const reqRef = doc(db, 'redemption_requests', requestId);
  try {
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) throw new Error('Redemption request not found.');
      const req = reqSnap.data() as RedemptionRequest;
      if (req.status !== 'pending') return;
      const userRef = doc(db, 'users', req.userId);
      const userSnap = decision === 'rejected' ? await tx.get(userRef) : null;
      const now = new Date().toISOString();

      tx.update(reqRef, {
        status: decision,
        adminNote: adminNote.trim(),
        reviewedAt: now,
      });

      if (decision === 'rejected' && userSnap?.exists()) {
        const ud = userSnap.data();
        tx.update(userRef, {
          availableCoins: addCoins(Number(ud.availableCoins || 0), req.coinsDebited),
          lifetimeRedeemedCoins: subtractCoins(
            Number(ud.lifetimeRedeemedCoins || 0),
            req.coinsDebited,
          ),
          updatedAt: now,
        });
        const ledgerId = makeDocId('rfd');
        tx.set(doc(db, 'users', req.userId, 'ledger', ledgerId), {
          id: ledgerId,
          userId: req.userId,
          title: `${req.optionName} Refund`,
          subtitle: adminNote.trim() || 'Refunded after review',
          type: 'bonus',
          coins: req.coinsDebited,
          referenceId: requestId,
          createdAt: now,
        });
      }

      const notifId = makeDocId('ntf');
      tx.set(doc(db, 'users', req.userId, 'notifications', notifId), {
        id: notifId,
        userId: req.userId,
        title: decision === 'approved' ? 'Payout Approved' : 'Redemption Refunded',
        message:
          decision === 'approved'
            ? `Your ₹${req.amountInr.toFixed(2)} ${req.optionName} payout has been approved.`
            : `₹${req.amountInr.toFixed(2)} ${req.optionName} was refunded (${req.coinsDebited.toFixed(2)} coins returned).`,
        category: 'payouts',
        isRead: false,
        createdAt: now,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `redemption_requests/${requestId}`);
  }
}

// --- Admin CRUD Helpers ---
export async function saveTaskSettings(settings: TaskSettingsDoc): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'task_config'), {
      ...settings,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/task_config');
  }
}

export async function saveTaskDoc(task: Omit<RewardTask, 'id' | 'createdAt' | 'completionsCount'> & { id?: string; completionsCount?: number; createdAt?: string }): Promise<string> {
  const isEdit = Boolean(task.id);
  const id = task.id ? sanitizeId(task.id) : makeDocId(task.category);
  const payload: Record<string, unknown> = {
    ...task,
    id,
    rewardCoins: roundCoins(task.rewardCoins),
  };
  if (!isEdit) {
    payload.completionsCount = task.completionsCount ?? 0;
    payload.createdAt = task.createdAt ?? new Date().toISOString();
  } else {
    if (task.completionsCount === undefined) delete payload.completionsCount;
    if (task.createdAt === undefined) delete payload.createdAt;
  }
  try {
    await setDoc(doc(db, 'tasks', id), payload, { merge: true });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tasks/${id}`);
  }
}

export async function toggleTaskActive(taskId: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'tasks', taskId), { isActive });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

export async function deleteTaskDoc(taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
  }
}

export async function savePromoCodeDoc(promo: Omit<PromoCode, 'id' | 'usedCount' | 'createdAt'> & { usedCount?: number; createdAt?: string }): Promise<void> {
  const codeId = normalizePromoCode(promo.code);
  if (!codeId) throw new Error('Enter a valid promo code.');
  const payload: Record<string, unknown> = {
    ...promo,
    id: codeId,
    code: codeId,
    rewardCoins: roundCoins(promo.rewardCoins),
  };
  if (promo.usedCount !== undefined) {
    payload.usedCount = promo.usedCount;
  }
  if (promo.createdAt !== undefined) {
    payload.createdAt = promo.createdAt;
  }
  try {
    const ref = doc(db, 'promo_codes', codeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      if (payload.usedCount === undefined) payload.usedCount = 0;
      if (payload.createdAt === undefined) payload.createdAt = new Date().toISOString();
    }
    await setDoc(ref, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `promo_codes/${codeId}`);
  }
}

export async function togglePromoEnabled(codeId: string, isEnabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'promo_codes', codeId), { isEnabled });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `promo_codes/${codeId}`);
  }
}

export async function deletePromoDoc(codeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'promo_codes', codeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promo_codes/${codeId}`);
  }
}

export async function saveRedeemOptionDoc(option: Omit<RedeemOption, 'id'> & { id?: string }): Promise<void> {
  const id = option.id ? sanitizeId(option.id) : makeDocId('opt');
  try {
    await setDoc(doc(db, 'redeem_options', id), { ...option, id }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `redeem_options/${id}`);
  }
}

export async function toggleRedeemOptionDoc(optionId: string, isEnabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'redeem_options', optionId), { isEnabled });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `redeem_options/${optionId}`);
  }
}

export async function deleteRedeemOptionDoc(optionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'redeem_options', optionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `redeem_options/${optionId}`);
  }
}
