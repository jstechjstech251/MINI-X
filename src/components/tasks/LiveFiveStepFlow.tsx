import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  HelpCircle,
  Loader2,
  Megaphone,
  MessageSquare,
  Phone,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatCoins } from '../../services/currency';
import {
  buildExternalLaunchHref,
  extractHelpVideoDocId,
  isHelpVideoDocRef,
  isLikelyVideoUrl,
  parseVideoSource,
  toSafeMediaUrl,
} from '../../services/externalLinks';
import { loadHelpVideoDoc } from '../../services/firestoreService';
import { isNativeCapacitorApp, openExternalUrlNative } from '../../services/nativeAppService';
import { evaluateScheduleWindow, type ScheduleWindow } from '../../services/schedule';
import type { LiveSession, LiveTaskConfig } from '../../types/models';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

interface LiveFiveStepFlowProps {
  category: 'wb' | 'tg';
  config: LiveTaskConfig;
  schedule: ScheduleWindow;
  activeSession: LiveSession | null;
  lastCompletedSession: LiveSession | null;
  onBack: () => void;
  onStartSubmitMobile: (mobileNumber: string) => Promise<void>;
  onSubmitAfterCode: (sessionId: string) => Promise<void>;
  onSubmitFinal: (sessionId: string) => Promise<void>;
  onDismissResult: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const LiveFiveStepFlow: React.FC<LiveFiveStepFlowProps> = ({
  category,
  config,
  schedule,
  activeSession,
  lastCompletedSession,
  onBack,
  onStartSubmitMobile,
  onSubmitAfterCode,
  onSubmitFinal,
  onDismissResult,
  onNotify,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [startedLocalStep2, setStartedLocalStep2] = useState(false);
  const [mobileInput, setMobileInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [docVideoDataUrl, setDocVideoDataUrl] = useState('');
  const [loadingDocVideo, setLoadingDocVideo] = useState(false);

  const isDocVideo = isHelpVideoDocRef(config.demoMediaUrl);
  const safeMedia = isDocVideo
    ? toSafeMediaUrl(docVideoDataUrl)
    : toSafeMediaUrl(config.demoMediaUrl);
  const effectiveMediaType: 'none' | 'video' | 'image' = isDocVideo
    ? 'video'
    : !safeMedia
      ? 'none'
      : config.demoMediaType === 'video' || isLikelyVideoUrl(safeMedia)
        ? 'video'
        : 'image';
  const parsedVideo = effectiveMediaType === 'video' ? parseVideoSource(safeMedia) : null;
  const isHttpVideo = Boolean(parsedVideo && parsedVideo.externalUrl);
  const hasHelpVideo = Boolean(
    isDocVideo || (effectiveMediaType === 'video' && parsedVideo && parsedVideo.kind !== 'none'),
  );
  const hasHelpImage = Boolean(effectiveMediaType === 'image' && safeMedia);

  const handleOpenDemoVideo = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const targetUrl = parsedVideo?.externalUrl || safeMedia;
    if (!targetUrl || !(targetUrl.startsWith('http://') || targetUrl.startsWith('https://'))) {
      e.preventDefault();
      return;
    }
    if (isNativeCapacitorApp()) {
      e.preventDefault();
      void openExternalUrlNative(targetUrl).then((opened) => {
        if (!opened) {
          const w = window.open(targetUrl, '_blank', 'noopener,noreferrer');
          if (!w) window.open(targetUrl, '_system');
        }
      });
    }
  };

  useEffect(() => {
    setVideoFailed(false);
  }, [config.demoMediaUrl, helpOpen]);

  useEffect(() => {
    if (!helpOpen) return;
    const docId = extractHelpVideoDocId(config.demoMediaUrl);
    if (!docId) {
      setDocVideoDataUrl('');
      setLoadingDocVideo(false);
      return;
    }
    let cancelled = false;
    setLoadingDocVideo(true);
    void loadHelpVideoDoc(docId)
      .then((url) => {
        if (!cancelled) setDocVideoDataUrl(url);
      })
      .finally(() => {
        if (!cancelled) setLoadingDocVideo(false);
      });
    return () => {
      cancelled = true;
    };
  }, [config.demoMediaUrl, helpOpen]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const scheduleStatus = evaluateScheduleWindow(schedule, now);
  const isClosed = !scheduleStatus.isOpen && !activeSession;
  const isWb = category === 'wb';
  const label = isWb ? 'WB Task' : 'TG Task';
  const rewardAmount =
    activeSession?.rewardCoins ?? lastCompletedSession?.rewardCoins ?? config.rewardCoins;

  // Strict 1-screen-at-a-time progression (1..5)
  let currentStep = 1;
  if (activeSession) {
    if (activeSession.stage === 'awaiting_code' || activeSession.stage === 'code_sent') {
      currentStep = 3;
    } else if (
      activeSession.stage === 'awaiting_number_msg' ||
      activeSession.stage === 'number_msg_sent'
    ) {
      currentStep = 4;
    } else if (activeSession.stage === 'awaiting_approval') {
      currentStep = 5;
    }
  } else if (lastCompletedSession) {
    currentStep = 5;
  } else if (startedLocalStep2) {
    currentStep = 2;
  }

  const isApprovedDone =
    Boolean(lastCompletedSession && !activeSession && lastCompletedSession.status === 'approved');
  const isRejectedDone =
    Boolean(lastCompletedSession && !activeSession && lastCompletedSession.status === 'rejected');

  const accentBadgeClass = isWb
    ? 'bg-gradient-to-br from-[#7C2AE8] to-[#A855F7] shadow-[0_0_24px_rgba(168,85,247,0.5)]'
    : 'bg-gradient-to-br from-[#2563EB] to-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.45)]';

  const heroCardTint = isWb
    ? 'from-[#361672]/95 via-[#1C0E3E]/95 to-[#100824]/95'
    : 'from-[#17286E]/95 via-[#151142]/95 to-[#0E0822]/95';

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify('Copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Copy failed — please copy manually.', 'error');
    }
  };

  const handleSubmitMobile = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (isClosed) {
      setError(`This task is closed right now. ${scheduleStatus.windowLabel}`);
      return;
    }
    const clean = mobileInput.trim();
    if (config.requireMobile && !/^\d{10,12}$/.test(clean)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    try {
      await onStartSubmitMobile(clean);
      setMobileInput('');
      setStartedLocalStep2(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit.');
    } finally {
      setLoading(false);
    }
  };

  const handleStep3Submit = async () => {
    if (!activeSession) return;
    setLoading(true);
    try {
      await onSubmitAfterCode(activeSession.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStep4Submit = async () => {
    if (!activeSession) return;
    setLoading(true);
    try {
      await onSubmitFinal(activeSession.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const elapsedSeconds = activeSession?.userSubmittedFinalAt
    ? Math.max(
        0,
        Math.floor((now.getTime() - new Date(activeSession.userSubmittedFinalAt).getTime()) / 1000),
      )
    : 0;

  const progressPct = isApprovedDone ? 100 : Math.round((currentStep / 5) * 100);

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-up">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to tasks"
            className="h-11 w-11 rounded-full bg-[#24134A]/90 border border-purple-400/35 flex items-center justify-center text-[#F8F6FC] hover:border-[#F5B727]/60 cursor-pointer shrink-0 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0 ${accentBadgeClass}`}
            >
              {isWb ? <Megaphone className="h-5 w-5" /> : <Send className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#C4A8FF] uppercase tracking-wider truncate">
                {label} · Screen {currentStep}/5
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-white truncate leading-tight">
                {config.title || label}
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label={`Open ${label} help guide`}
            className="min-h-[38px] px-3 rounded-full bg-[#24134A]/90 border border-purple-400/35 hover:border-[#F5B727]/60 text-xs font-bold text-[#F8F6FC] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <HelpCircle className="h-4 w-4 text-[#FFE066]" />
            <span>Help</span>
          </button>
          <div className="px-3 py-1.5 rounded-full bg-[#3A280A] border border-[#F5B727]/55 font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FFE066] inline-flex items-center gap-1.5 shrink-0 shadow-[0_0_18px_-6px_rgba(245,183,39,0.6)]">
            <Coins className="h-3.5 w-3.5" />
            <span>+{formatCoins(rewardAmount)}</span>
          </div>
        </div>
      </div>

      {/* Sleek Glowing Progress Rail (no upcoming step names revealed) */}
      <div
        className="h-2 w-full rounded-full bg-[#180E32] border border-purple-400/20 overflow-hidden"
        aria-label={`Screen ${currentStep} of 5`}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${progressPct}%`,
            background: isApprovedDone
              ? 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
              : isRejectedDone
                ? 'linear-gradient(90deg, #EF4444 0%, #F87171 100%)'
                : isWb
                  ? 'linear-gradient(90deg, #7C2AE8 0%, #C084FC 55%, #F5B727 100%)'
                  : 'linear-gradient(90deg, #2563EB 0%, #38BDF8 55%, #F5B727 100%)',
          }}
        />
      </div>

      {/* Live IST Window Status Bar */}
      <div
        className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border ${
          scheduleStatus.isOpen
            ? 'bg-gradient-to-r from-[#0F2A22]/90 to-[#111F2D]/90 border-[#34D399]/35'
            : 'bg-gradient-to-r from-[#2E131D]/90 to-[#1C0E28]/90 border-[#F87171]/35'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              scheduleStatus.isOpen
                ? 'bg-[#34D399] shadow-[0_0_10px_#34D399] animate-pulse'
                : 'bg-[#F87171]'
            }`}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{scheduleStatus.reason}</div>
            <div className="text-[11px] text-[#C3B8DE] truncate">{scheduleStatus.windowLabel}</div>
          </div>
        </div>
        <div
          className={`px-2.5 py-1 rounded-lg bg-black/30 font-mono tabular-nums text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 shrink-0 ${
            scheduleStatus.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'
          }`}
        >
          <Clock className="h-3 w-3" />
          <span>{scheduleStatus.countdownLabel}</span>
        </div>
      </div>



      {/* ================================================================ */}
      {/* SCREEN 1: START TASK                                             */}
      {/* ================================================================ */}
      {currentStep === 1 && (
        <div
          className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-br ${heroCardTint} border border-purple-400/40 space-y-5`}
        >

          <div className="relative z-10 flex flex-col items-center text-center pt-1 space-y-3">
            <div
              className={`h-16 w-16 rounded-2xl flex items-center justify-center text-white ${accentBadgeClass}`}
            >
              {isWb ? <Megaphone className="h-8 w-8" /> : <Send className="h-8 w-8" />}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">Start {label}</h2>
              <p className="mt-1.5 text-sm text-[#C3B8DE] max-w-sm mx-auto leading-relaxed">
                {config.rulesText ||
                  'Tap Start Task below to begin. Complete each screen one by one for fast reward approval.'}
              </p>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-3">
            <div className="rounded-2xl p-3.5 gold-card-surface text-center">
              <div className="text-[11px] font-medium text-[#FFE6A3]">Reward Per Task</div>
              <div className="mt-1 font-mono tabular-nums text-xl font-bold text-[#FFE066]">
                +{formatCoins(config.rewardCoins)}
              </div>
              <div className="text-[10px] text-[#F5C542]/80">coins</div>
            </div>
            <div className="rounded-2xl p-3.5 purple-card-surface text-center">
              <div className="text-[11px] font-medium text-[#C3B8DE]">Approval Speed</div>
              <div className="mt-1 font-mono tabular-nums text-xl font-bold text-[#34D399] inline-flex items-center justify-center gap-1">
                <Zap className="h-4 w-4" />
                <span>~1 min</span>
              </div>
              <div className="text-[10px] text-[#9A82CC]">auto credit</div>
            </div>
          </div>

          {isClosed && (
            <div className="relative z-10 flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[#2E121C] border border-[#F87171]/40 text-xs text-[#FCA5A5]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {label} is closed right now. Open window: {scheduleStatus.windowLabel}.
              </span>
            </div>
          )}

          <div className="relative z-10 space-y-3">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="w-full min-h-[48px] rounded-2xl bg-[#24134A] border border-[#F5B727]/45 hover:border-[#F5B727] text-sm font-bold text-[#FFE066] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <HelpCircle className="h-4 w-4" />
              <span>
                {hasHelpVideo
                  ? 'Help — Watch Demo Video'
                  : hasHelpImage
                    ? 'Help — View Demo Guide'
                    : 'Help — How to Complete'}
              </span>
            </button>

            <button
              type="button"
              disabled={isClosed}
              onClick={() => {
                setError(null);
                setStartedLocalStep2(true);
              }}
              className="w-full min-h-[54px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>{isClosed ? 'Window Closed' : 'Start Task'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* SCREEN 2: ENTER MOBILE NUMBER & SUBMIT                           */}
      {/* ================================================================ */}
      {currentStep === 2 && (
        <div
          className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-br ${heroCardTint} border border-purple-400/40 shadow-[0_18px_42px_-20px_rgba(124,42,232,0.75)]`}
        >
          <form onSubmit={handleSubmitMobile} className="space-y-5" noValidate>
            <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
              <div className="h-14 w-14 rounded-2xl gold-gradient-bg flex items-center justify-center text-[#1A0D02] shadow-[0_0_24px_rgba(245,183,39,0.5)]">
                <Phone className="h-7 w-7" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                {config.requireMobile ? 'Enter Mobile Number' : 'Ready to Submit'}
              </h2>
              <p className="text-xs sm:text-sm text-[#C3B8DE] max-w-sm leading-relaxed">
                {config.requireMobile
                  ? 'Enter your mobile number below and tap Submit. Next screen opens immediately.'
                  : 'Mobile number is optional for this task. Tap Submit to continue.'}
              </p>
            </div>

            {config.requireMobile && (
              <div className="space-y-2">
                <label
                  htmlFor="live-mobile"
                  className="block text-xs font-semibold text-[#FFE066]"
                >
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="h-5 w-5 text-[#C4A8FF] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="live-mobile"
                    type="tel"
                    inputMode="numeric"
                    autoFocus
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full min-h-[56px] pl-12 pr-4 rounded-2xl bg-[#0D061C] border-2 border-purple-400/35 font-mono tabular-nums text-lg font-bold tracking-wider text-white placeholder:text-[#7E739B] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-[#F5B727] transition-colors"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[#2E121C] border border-[#F87171]/40 text-xs text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => setStartedLocalStep2(false)}
                className="min-h-[54px] rounded-2xl"
              >
                Back
              </Button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 min-h-[54px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? 'Submitting…' : 'Submit'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================ */}
      {/* SCREEN 3: RECEIVE CODE FROM ADMIN                                */}
      {/* ================================================================ */}
      {currentStep === 3 && activeSession && (
        <div
          className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-br ${heroCardTint} border border-purple-400/40 shadow-[0_18px_42px_-20px_rgba(124,42,232,0.75)] space-y-5`}
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-black/30 border border-white/10 text-xs">
            <span className="text-[#C3B8DE] truncate">
              Mobile:{' '}
              <span className="font-mono tabular-nums font-bold text-white">
                {activeSession.mobileNumber || 'Submitted'}
              </span>
            </span>
            <span className="text-[#34D399] font-semibold inline-flex items-center gap-1.5 shrink-0">
              <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
              Live
            </span>
          </div>

          {activeSession.stage === 'awaiting_code' ? (
            <div className="py-10 text-center space-y-4">
              <div className="relative mx-auto h-18 w-18 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-[#C084FC]/30" />
                <span className="absolute inset-1.5 rounded-full border-2 border-[#F5B727]/70 border-t-transparent animate-spin" />
                <div className="h-12 w-12 rounded-full bg-[#2B145B] flex items-center justify-center text-[#FFE066]">
                  <Sparkles className="h-6 w-6" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-white">Waiting for Live Code</h2>
                <p className="text-xs sm:text-sm text-[#C3B8DE] max-w-xs mx-auto leading-relaxed">
                  Your number has been received. Please wait — your live code will appear right here automatically.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#34D399]">
                <CheckCircle2 className="h-5 w-5" />
                <span>Live Code Received!</span>
              </div>

              {/* Signature Dashed Gold Copy Box */}
              <div className="rounded-2xl bg-[#0D061C] border-2 border-dashed border-[#F5B727]/85 p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#C3B8DE] uppercase tracking-wider">
                    Your Code
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold tracking-wider text-[#FFE066] break-all">
                    {activeSession.adminCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('code', activeSession.adminCode)}
                  aria-label="Copy code"
                  className="h-12 px-4 rounded-xl bg-[#3B1980] border border-purple-300/45 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#5B21B6] cursor-pointer shrink-0 transition-colors"
                >
                  {copiedKey === 'code' ? (
                    <Check className="h-4 w-4 text-[#34D399]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedKey === 'code' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {activeSession.adminCodeNote && (
                <div className="rounded-2xl bg-[#201146]/90 border border-purple-400/25 p-4 text-sm text-[#F8F6FC] leading-relaxed whitespace-pre-wrap">
                  {activeSession.adminCodeNote}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleStep3Submit}
                className="w-full min-h-[54px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? 'Submitting…' : 'Submit & Continue'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* SCREEN 4: RECEIVE NUMBER + MESSAGE BELOW                         */}
      {/* ================================================================ */}
      {currentStep === 4 && activeSession && (
        <div
          className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-br ${heroCardTint} border border-purple-400/40 shadow-[0_18px_42px_-20px_rgba(124,42,232,0.75)] space-y-5`}
        >
          {activeSession.stage === 'awaiting_number_msg' ? (
            <div className="py-10 text-center space-y-4">
              <div className="relative mx-auto h-18 w-18 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-[#38BDF8]/30" />
                <span className="absolute inset-1.5 rounded-full border-2 border-[#C084FC]/70 border-t-transparent animate-spin" />
                <div className="h-12 w-12 rounded-full bg-[#24134A] flex items-center justify-center text-[#7DD3FC]">
                  <MessageSquare className="h-6 w-6" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-white">Waiting for Number & Message</h2>
                <p className="text-xs sm:text-sm text-[#C3B8DE] max-w-xs mx-auto leading-relaxed">
                  Keep this screen open. Your number and instructions will appear right here live.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#34D399]">
                <CheckCircle2 className="h-5 w-5" />
                <span>Number & Message Ready!</span>
              </div>

              {/* Dashed Gold Number Box */}
              <div className="rounded-2xl bg-[#0D061C] border-2 border-dashed border-[#F5B727]/85 p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#C3B8DE] uppercase tracking-wider">
                    Number
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold tracking-wider text-[#FFE066] break-all">
                    {activeSession.adminNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('number', activeSession.adminNumber)}
                  aria-label="Copy number"
                  className="h-12 px-4 rounded-xl bg-[#3B1980] border border-purple-300/45 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#5B21B6] cursor-pointer shrink-0 transition-colors"
                >
                  {copiedKey === 'number' ? (
                    <Check className="h-4 w-4 text-[#34D399]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedKey === 'number' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Message Box Below */}
              {activeSession.adminBottomMessage && (
                <div className="rounded-2xl bg-[#1D1040]/95 border border-purple-400/35 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#C4A8FF] inline-flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Message</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('msg', activeSession.adminBottomMessage)}
                      className="px-2.5 py-1 rounded-lg bg-[#3B1980]/80 border border-purple-300/30 text-[11px] font-semibold text-[#FFE066] inline-flex items-center gap-1 hover:bg-[#5B21B6] cursor-pointer"
                    >
                      {copiedKey === 'msg' ? (
                        <Check className="h-3 w-3 text-[#34D399]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedKey === 'msg' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-sm text-white leading-relaxed whitespace-pre-wrap">
                    {activeSession.adminBottomMessage}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleStep4Submit}
                className="w-full min-h-[54px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? 'Submitting…' : 'Submit for Approval'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* SCREEN 5: FINAL APPROVAL (~1 MIN) & AUTO RESET                   */}
      {/* ================================================================ */}
      {currentStep === 5 && (activeSession || lastCompletedSession) && (
        <div
          className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 text-center space-y-5 border shadow-[0_18px_42px_-20px_rgba(124,42,232,0.75)] ${
            isApprovedDone
              ? 'bg-gradient-to-br from-[#0E3328] via-[#121F30] to-[#0D071B] border-[#34D399]/50'
              : isRejectedDone
                ? 'bg-gradient-to-br from-[#3A1420] via-[#1D0C26] to-[#0D071B] border-[#F87171]/50'
                : `bg-gradient-to-br ${heroCardTint} border-[#F5B727]/45`
          }`}
        >
          {isApprovedDone && lastCompletedSession ? (
            <>
              <div className="relative mx-auto h-16 w-16 flex items-center justify-center">
                <div className="relative h-16 w-16 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#34D399] flex items-center justify-center text-[#052319]">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-widest text-[#34D399]">
                  Task Approved
                </div>
                <h2 className="font-mono tabular-nums text-3xl font-extrabold text-[#FFE066]">
                  +{formatCoins(lastCompletedSession.rewardCoins)} Coins
                </h2>
                <p className="text-sm text-[#C3B8DE] max-w-xs mx-auto leading-relaxed pt-1">
                  Reward has been credited to your wallet automatically. Ready for the next round!
                </p>
              </div>
              <button
                type="button"
                onClick={onDismissResult}
                className="w-full min-h-[54px] rounded-2xl gold-gradient-bg text-[#1A0D02] font-bold text-base inline-flex items-center justify-center gap-2 shadow-[0_10px_26px_-8px_rgba(245,183,39,0.75)] hover:brightness-105 transition-all cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Start Next {label}</span>
              </button>
            </>
          ) : isRejectedDone && lastCompletedSession ? (
            <>
              <div className="h-16 w-16 mx-auto rounded-2xl bg-[#4C1726] border border-[#F87171]/40 flex items-center justify-center text-[#FCA5A5]">
                <XCircle className="h-8 w-8" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold text-white">Submission Rejected</h2>
                <p className="text-sm text-[#C3B8DE] max-w-xs mx-auto leading-relaxed">
                  {lastCompletedSession.adminNote || 'This round could not be approved. You can try again.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onDismissResult}
                className="w-full min-h-[54px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Start Again</span>
              </button>
            </>
          ) : (
            <>
              <div className="relative mx-auto h-18 w-18 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-[#F5B727]/50 border-t-transparent animate-spin" />
                <div className="relative h-14 w-14 rounded-full gold-gradient-bg flex items-center justify-center text-[#1A0D02]">
                  <Coins className="h-7 w-7" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold text-white">Approval in Progress</h2>
                <p className="text-sm text-[#C3B8DE] max-w-xs mx-auto leading-relaxed">
                  Please wait — approval usually takes about 1 minute and{' '}
                  <span className="font-mono tabular-nums font-bold text-[#FFE066]">
                    +{formatCoins(rewardAmount)} coins
                  </span>{' '}
                  will credit automatically.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0D061C] border border-[#F5B727]/45 font-mono tabular-nums text-sm font-bold text-[#FFE066]">
                <Clock className="h-4 w-4" />
                <span>
                  {String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:
                  {String(elapsedSeconds % 60).padStart(2, '0')}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Help Modal — Demo video mounts strictly when user taps Help */}
      <Dialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={`${label} Help Guide`}
        subtitle="Task start karne se pehle guide dekh lein"
      >
        <div className="space-y-4">
          {hasHelpVideo && isDocVideo && loadingDocVideo ? (
            <div className="rounded-2xl p-8 text-center space-y-2 bg-[#090514] border border-purple-400/25">
              <Loader2 className="h-7 w-7 text-[#FFE066] animate-spin mx-auto" />
              <p className="text-xs text-[#C3B8DE]">Loading help video…</p>
            </div>
          ) : hasHelpVideo && parsedVideo ? (
            parsedVideo.kind === 'youtube' || parsedVideo.kind === 'drive' ? (
              <div className="space-y-3">
                <div className="rounded-2xl overflow-hidden bg-black border border-[#F5B727]/35 aspect-video">
                  <iframe
                    src={parsedVideo.embedUrl}
                    title={`${label} demo video`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
                <a
                  href={buildExternalLaunchHref(parsedVideo.externalUrl)}
                  target="_blank"
                  rel="noopener noreferrer external"
                  onClick={handleOpenDemoVideo}
                  className="w-full min-h-[44px] rounded-xl bg-[#24134A] border border-purple-400/35 hover:border-[#F5B727]/60 text-xs font-bold text-[#FFE066] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>
                    {parsedVideo.kind === 'youtube' ? 'Open on YouTube' : 'Open Video Outside App'}
                  </span>
                </a>
              </div>
            ) : parsedVideo.kind === 'external' ? (
              <div className="rounded-2xl p-5 text-center space-y-3 bg-[#090514] border border-[#F5B727]/35">
                <Play className="h-8 w-8 text-[#FFE066] mx-auto" />
                <p className="text-xs text-[#C3B8DE]">
                  Demo video bahar player / app me dekhne ke liye niche button par tap karein:
                </p>
                <a
                  href={buildExternalLaunchHref(parsedVideo.externalUrl)}
                  target="_blank"
                  rel="noopener noreferrer external"
                  onClick={handleOpenDemoVideo}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl gold-gradient-bg text-[#1A0D02] text-xs font-bold"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Watch Demo Video</span>
                </a>
              </div>
            ) : videoFailed ? (
              <div className="rounded-2xl p-5 text-center space-y-3 bg-[#090514] border border-purple-400/25">
                <p className="text-xs text-[#FCA5A5]">
                  Video preview yahan load nahi hua. Niche button se bahar player me dekhein:
                </p>
                <a
                  href={buildExternalLaunchHref(parsedVideo.externalUrl)}
                  target="_blank"
                  rel="noopener noreferrer external"
                  onClick={handleOpenDemoVideo}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl gold-gradient-bg text-[#1A0D02] text-xs font-bold"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open Demo Video</span>
                </a>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl overflow-hidden bg-black border border-[#F5B727]/35">
                  <video
                    src={parsedVideo.embedUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onError={() => setVideoFailed(true)}
                    className="w-full max-h-[55vh] bg-black"
                  />
                </div>
                {isHttpVideo && (
                  <a
                    href={buildExternalLaunchHref(parsedVideo.externalUrl)}
                    target="_blank"
                    rel="noopener noreferrer external"
                    onClick={handleOpenDemoVideo}
                    className="w-full min-h-[44px] rounded-xl bg-[#24134A] border border-purple-400/35 hover:border-[#F5B727]/60 text-xs font-bold text-[#FFE066] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Video Outside App</span>
                  </a>
                )}
              </div>
            )
          ) : hasHelpImage ? (
            <div className="rounded-2xl overflow-hidden border border-[#F5B727]/35 bg-[#090514]">
              <img
                src={safeMedia}
                alt={`${label} demo guide`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[55vh] object-contain"
              />
            </div>
          ) : (
            <div className="rounded-2xl p-5 text-center space-y-2 bg-[#090514] border border-purple-400/25">
              <HelpCircle className="h-8 w-8 text-[#C4A8FF] mx-auto" />
              <p className="text-sm font-semibold text-white">No Demo Video Added Yet</p>
              <p className="text-xs text-[#C3B8DE]">
                Jab bhi demo video upload hoga, aapko yahan Help me dikh jayega.
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-[#1A1034] border border-purple-400/20 p-4 space-y-1.5">
            <div className="text-xs font-bold text-[#FFE066]">Task Rules</div>
            <p className="text-xs sm:text-sm text-[#C3B8DE] leading-relaxed whitespace-pre-wrap">
              {config.rulesText ||
                'Tap Start Task, follow each screen step-by-step, and wait for automatic reward credit.'}
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => setHelpOpen(false)}
          >
            Got It
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
