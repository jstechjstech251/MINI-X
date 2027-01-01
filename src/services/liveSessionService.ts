import {
  arrayUnion,
  doc,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { addCoins, roundCoins } from './currency';
import { createAdminAlert, REFERRAL_REQUIRED_WB_TASKS } from './firestoreService';
import type { LiveSession, LiveSessionMessage } from '../types/models';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`.replace(
    /[^a-zA-Z0-9_-]/g,
    '_',
  );
}

/**
 * Step 2 -> Creates a live WB or TG session after user enters mobile number and taps Submit.
 */
export async function createLiveSession(params: {
  category: 'wb' | 'tg';
  user: { uid: string; displayName: string; email: string };
  mobileNumber: string;
  rewardCoins: number;
}): Promise<string> {
  const id = makeId(params.category);
  const now = new Date().toISOString();
  const initialMsg: LiveSessionMessage = {
    id: makeId('msg'),
    sender: 'user',
    label: 'Mobile Submitted',
    text: params.mobileNumber ? `Mobile: ${params.mobileNumber}` : 'Started without mobile number',
    createdAt: now,
  };

  const payload: LiveSession = {
    id,
    category: params.category,
    userId: params.user.uid,
    userName: params.user.displayName,
    userEmail: params.user.email,
    mobileNumber: params.mobileNumber.trim(),
    rewardCoins: roundCoins(params.rewardCoins),
    stage: 'awaiting_code',
    status: 'active',
    adminCode: '',
    adminCodeNote: '',
    adminNumber: '',
    adminBottomMessage: '',
    adminNote: '',
    history: [initialMsg],
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'live_sessions', id), payload);
    const label = params.category.toUpperCase();
    const mobileInfo = params.mobileNumber.trim() ? ` · Mobile: ${params.mobileNumber.trim()}` : '';
    void createAdminAlert({
      type: params.category === 'wb' ? 'wb_started' : 'tg_started',
      senderUid: params.user.uid,
      senderName: params.user.displayName,
      mobileNumber: params.mobileNumber.trim(),
      category: params.category,
      title: `${label} Task Started (${params.user.displayName})`,
      message: `${params.user.displayName} confirmed ${label} task${mobileInfo}. Send code now!`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `live_sessions/${id}`);
  }
}

/**
 * Admin Step 3 -> Sends code (and optional note) to user's live screen.
 */
export async function adminSendLiveCode(params: {
  sessionId: string;
  userId: string;
  category: 'wb' | 'tg';
  code: string;
  note?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const msg: LiveSessionMessage = {
    id: makeId('msg'),
    sender: 'admin',
    label: 'Code Sent',
    text: params.note?.trim() ? `${params.code.trim()} — ${params.note.trim()}` : params.code.trim(),
    createdAt: now,
  };
  try {
    await updateDoc(doc(db, 'live_sessions', params.sessionId), {
      stage: 'code_sent',
      adminCode: params.code.trim(),
      adminCodeNote: params.note?.trim() || '',
      history: arrayUnion(msg),
      updatedAt: now,
    });
    const notifId = makeId('ntf');
    await setDoc(doc(db, 'users', params.userId, 'notifications', notifId), {
      id: notifId,
      userId: params.userId,
      title: `${params.category.toUpperCase()} Task: Code Received`,
      message: `Your live code is ready: ${params.code.trim()}`,
      category: 'rewards',
      isRead: false,
      createdAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `live_sessions/${params.sessionId}`);
  }
}

/**
 * User Step 3 -> Taps Submit after receiving code -> moves to Step 4 waiting for Number + Message.
 */
export async function userSubmitAfterCode(
  sessionId: string,
  meta?: { uid: string; displayName: string; category: 'wb' | 'tg'; mobileNumber?: string },
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'live_sessions', sessionId), {
      stage: 'awaiting_number_msg',
      userSubmittedCodeAt: now,
      updatedAt: now,
    });
    if (meta) {
      const label = meta.category.toUpperCase();
      void createAdminAlert({
        type: meta.category === 'wb' ? 'wb_code_done' : 'tg_code_done',
        senderUid: meta.uid,
        senderName: meta.displayName,
        mobileNumber: meta.mobileNumber || '',
        category: meta.category,
        title: `${label} Code Submitted (${meta.displayName})`,
        message: `${meta.displayName} completed the code step. Send number + message now!`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `live_sessions/${sessionId}`);
  }
}

/**
 * Admin Step 4 -> Sends Number and Message below it to user's live screen.
 */
export async function adminSendLiveNumberAndMsg(params: {
  sessionId: string;
  userId: string;
  category: 'wb' | 'tg';
  numberText: string;
  bottomMessage: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const msg: LiveSessionMessage = {
    id: makeId('msg'),
    sender: 'admin',
    label: 'Number & Message Sent',
    text: `${params.numberText.trim()}${params.bottomMessage.trim() ? ` | ${params.bottomMessage.trim()}` : ''}`,
    createdAt: now,
  };
  try {
    await updateDoc(doc(db, 'live_sessions', params.sessionId), {
      stage: 'number_msg_sent',
      adminNumber: params.numberText.trim(),
      adminBottomMessage: params.bottomMessage.trim(),
      history: arrayUnion(msg),
      updatedAt: now,
    });
    const notifId = makeId('ntf');
    await setDoc(doc(db, 'users', params.userId, 'notifications', notifId), {
      id: notifId,
      userId: params.userId,
      title: `${params.category.toUpperCase()} Task: Number & Message Ready`,
      message: params.bottomMessage.trim() || `Your live number is ready: ${params.numberText.trim()}.`,
      category: 'rewards',
      isRead: false,
      createdAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `live_sessions/${params.sessionId}`);
  }
}

/**
 * User Step 4 -> Taps Submit after receiving Number + Message -> moves to Step 5 (Approval queue).
 */
export async function userSubmitFinal(
  sessionId: string,
  meta?: { uid: string; displayName: string; category: 'wb' | 'tg'; mobileNumber?: string },
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'live_sessions', sessionId), {
      stage: 'awaiting_approval',
      userSubmittedFinalAt: now,
      updatedAt: now,
    });
    if (meta) {
      const label = meta.category.toUpperCase();
      void createAdminAlert({
        type: meta.category === 'wb' ? 'wb_final_submit' : 'tg_final_submit',
        senderUid: meta.uid,
        senderName: meta.displayName,
        mobileNumber: meta.mobileNumber || '',
        category: meta.category,
        title: `${label} Ready for Approval (${meta.displayName})`,
        message: `${meta.displayName} submitted the final step. Approve within 1 min to credit coins!`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `live_sessions/${sessionId}`);
  }
}

/**
 * Admin Step 5 -> Atomic Approve (credits exact fractional coins) or Reject.
 */
export async function adminDecideLiveSession(params: {
  sessionId: string;
  decision: 'approved' | 'rejected';
  adminNote?: string;
}): Promise<void> {
  const sessionRef = doc(db, 'live_sessions', params.sessionId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(sessionRef);
      if (!snap.exists()) throw new Error('Live session not found.');
      const session = snap.data() as LiveSession;
      if (session.status !== 'active') {
        throw new Error(`Session already ${session.status}.`);
      }

      const userRef = doc(db, 'users', session.userId);
      const referralRef = doc(db, 'referrals', session.userId);
      const settingsRef = doc(db, 'settings', 'task_config');

      // ALL transaction reads MUST execute before any writes
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User document not found.');
      const isWbApproval = params.decision === 'approved' && session.category === 'wb';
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

      const ud = userSnap.data();
      const now = new Date().toISOString();
      const rewardCoins = roundCoins(Number(session.rewardCoins || 0.20));

      tx.update(sessionRef, {
        stage: params.decision,
        status: params.decision,
        adminNote: params.adminNote?.trim() || '',
        reviewedAt: now,
        updatedAt: now,
      });

      if (params.decision === 'approved') {
        const nextWbCount =
          Number(ud.wbCompletedCount || 0) + (session.category === 'wb' ? 1 : 0);
        const userPatch: Record<string, unknown> = {
          availableCoins: addCoins(Number(ud.availableCoins || 0), rewardCoins),
          lifetimeEarnedCoins: addCoins(Number(ud.lifetimeEarnedCoins || 0), rewardCoins),
          updatedAt: now,
        };
        if (session.category === 'wb') {
          userPatch.wbCompletedCount = nextWbCount;
        }
        tx.update(userRef, userPatch);

        const ledgerId = makeId(session.category);
        tx.set(doc(db, 'users', session.userId, 'ledger', ledgerId), {
          id: ledgerId,
          userId: session.userId,
          title: `${session.category.toUpperCase()} Live Task`,
          subtitle: session.mobileNumber ? `Approved · ${session.mobileNumber}` : 'Live approval completed',
          type: 'earned',
          coins: rewardCoins,
          referenceId: params.sessionId,
          createdAt: now,
        });

        // Update referral progress & unlock live Admin-set bonus on 5th approved WB task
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
              const rLedgerId = makeId('refb');
              tx.set(doc(db, 'users', String(refData.referrerUid), 'ledger', rLedgerId), {
                id: rLedgerId,
                userId: String(refData.referrerUid),
                title: 'Referral Bonus Approved',
                subtitle: `${refData.friendName || session.userName}${refData.friendReferralCode ? ` (${refData.friendReferralCode})` : ''} completed ${required} WB tasks`,
                type: 'bonus',
                coins: bonusCoins,
                referenceId: session.userId,
                createdAt: now,
              });
              const rNotifId = makeId('ntf');
              tx.set(doc(db, 'users', String(refData.referrerUid), 'notifications', rNotifId), {
                id: rNotifId,
                userId: String(refData.referrerUid),
                title: `Referral Approved! (+${bonusCoins.toFixed(2)})`,
                message: `${refData.friendName || session.userName}${refData.friendReferralCode ? ` (${refData.friendReferralCode})` : ''} completed ${required} WB tasks. +${bonusCoins.toFixed(2)} coins credited!`,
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

      const notifId = makeId('ntf');
      tx.set(doc(db, 'users', session.userId, 'notifications', notifId), {
        id: notifId,
        userId: session.userId,
        title:
          params.decision === 'approved'
            ? `${session.category.toUpperCase()} Task Approved (+${rewardCoins.toFixed(2)})`
            : `${session.category.toUpperCase()} Task Rejected`,
        message:
          params.decision === 'approved'
            ? `+${rewardCoins.toFixed(2)} coins automatically credited! You can start the next task now.`
            : params.adminNote?.trim() || 'Your submission could not be approved. Please try again.',
        category: 'rewards',
        isRead: false,
        createdAt: now,
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `live_sessions/${params.sessionId}`);
  }
}
