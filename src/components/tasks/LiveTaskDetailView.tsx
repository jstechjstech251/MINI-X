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
  ImagePlus,
  Lock,
  MessageSquare,
  Phone,
  Play,
  ShieldAlert,
  Volume2,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { formatCoins, formatRelativeDate, formatTimeShort } from '../../services/currency';
import {
  buildExternalLaunchHref,
  isPlayStoreUrl,
  normalizeStartUrl,
  parseVideoSource,
  toSafeMediaUrl,
} from '../../services/externalLinks';
import { isNativeCapacitorApp, openExternalUrlNative } from '../../services/nativeAppService';
import { compressImageToDataUrl } from '../../services/mediaService';
import { evaluateScheduleWindow, type ScheduleWindow } from '../../services/schedule';
import type { RewardTask, TaskSubmission } from '../../types/models';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface LiveTaskDetailViewProps {
  task: RewardTask;
  submission?: TaskSubmission;
  schedule?: ScheduleWindow;
  onBack: () => void;
  onSubmit: (payload: {
    mobileNumber?: string;
    proofText?: string;
    proofImageUrl?: string;
  }) => Promise<void>;
  onClickOkay: (submissionId: string) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const LiveTaskDetailView: React.FC<LiveTaskDetailViewProps> = ({
  task,
  submission,
  schedule,
  onBack,
  onSubmit,
  onClickOkay,
  onNotify,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [mobileNumber, setMobileNumber] = useState('');
  const [proofText, setProofText] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [processingProofImg, setProcessingProofImg] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [okayLoading, setOkayLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [showVideo, setShowVideo] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [retryingRejected, setRetryingRejected] = useState(false);
  const [hasStartedTask, setHasStartedTask] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(`minix_started_task_${task.id}`) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setShowVideo(false);
    setVideoFailed(false);
    setRetryingRejected(false);
    setProofImageUrl('');
    setZoomImageUrl(null);
    setError(null);
    try {
      setHasStartedTask(window.localStorage.getItem(`minix_started_task_${task.id}`) === '1');
    } catch {
      setHasStartedTask(false);
    }
  }, [task.id]);

  useEffect(() => {
    if (!schedule) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [schedule]);

  const scheduleStatus = schedule ? evaluateScheduleWindow(schedule, now) : null;
  const isTimedCategory = task.category === 'wb' || task.category === 'tg';
  const isRetrying = Boolean(submission?.status === 'rejected' && retryingRejected);
  const windowClosed = Boolean(
    isTimedCategory && scheduleStatus && !scheduleStatus.isOpen && (!submission || isRetrying),
  );

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedText(value);
      onNotify('Copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedText(null), 1800);
    } catch {
      onNotify('Could not copy automatically. Select and copy manually.', 'error');
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (windowClosed) {
      setError(`This task is currently closed. ${scheduleStatus?.reason ?? ''}`);
      return;
    }

    if (task.category === 'app' && !hasStartedTask) {
      setError('Pehle "Start Task" button par click karke task start karein.');
      return;
    }

    const trimmedMobile = mobileNumber.trim();
    if (task.requireMobile) {
      if (!/^[6-9]\d{9}$/.test(trimmedMobile) && !/^\d{10,12}$/.test(trimmedMobile)) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
    }

    if (task.requireProof && proofText.trim().length < 2 && !proofImageUrl) {
      setError(`Please provide ${task.proofLabel || 'the required proof'} or upload a screenshot.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        mobileNumber: task.requireMobile ? trimmedMobile : undefined,
        proofText: proofText.trim() || undefined,
        proofImageUrl: proofImageUrl || undefined,
      });
      setRetryingRejected(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectProofScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setProcessingProofImg(true);
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxDim: 760,
        quality: 0.62,
        maxChars: 160_000,
      });
      setProofImageUrl(compressed);
      onNotify('Proof screenshot attached!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Screenshot select failed.', 'error');
    } finally {
      setProcessingProofImg(false);
    }
  };

  const handleOkay = async () => {
    if (!submission || submission.okayClicked) return;
    setOkayLoading(true);
    try {
      await onClickOkay(submission.id);
      onNotify('Status updated to Okay!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    } finally {
      setOkayLoading(false);
    }
  };

  const categoryTitle =
    task.category === 'wb'
      ? 'WB Task'
      : task.category === 'tg'
        ? 'TG Task'
        : task.category === 'copy'
          ? 'Copy Task'
          : task.appSection === 'review_earn'
            ? 'Review & Earn'
            : task.appSection === 'follow_join'
              ? 'Follow & Join'
              : 'App Download';

  const safeStartUrl = normalizeStartUrl(task.downloadUrl);
  const isPlayStoreOffer = isPlayStoreUrl(safeStartUrl);
  const imageSrc = toSafeMediaUrl(
    task.taskImageUrl || (task.demoMediaType === 'image' ? task.demoMediaUrl : ''),
  );
  const demoScreenshotSrc = toSafeMediaUrl(task.demoScreenshotUrl);
  const parsedVideo = parseVideoSource(
    task.taskVideoUrl || (task.demoMediaType === 'video' ? task.demoMediaUrl : ''),
  );
  const videoSrc = parsedVideo.externalUrl;
  const voiceSrc = toSafeMediaUrl(task.voiceGuideUrl);
  const submissionProofSrc = toSafeMediaUrl(submission?.proofImageUrl);
  const showProofScreenshotInput =
    task.category === 'app' || task.requireProof || Boolean(demoScreenshotSrc);
  const singleRulesText = (
    task.rulesText ||
    task.instructions ||
    task.description ||
    task.steps.join('\n')
  ).trim();
  const isProofUnlocked = task.category !== 'app' || hasStartedTask;

  const markTaskStarted = () => {
    setHasStartedTask(true);
    setError(null);
    try {
      window.localStorage.setItem(`minix_started_task_${task.id}`, '1');
    } catch {
      // ignore storage quota errors
    }
    onNotify('Task start ho gaya! App complete karke screenshot upload karein.', 'success');
  };

  const handleStartTaskClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    markTaskStarted();
    if (!safeStartUrl) {
      e.preventDefault();
      return;
    }
    if (isNativeCapacitorApp()) {
      // Prevent WebView from silently ignoring target="_blank" or intent:// links.
      e.preventDefault();
      void openExternalUrlNative(safeStartUrl).then((openedNatively) => {
        if (!openedNatively) {
          const w = window.open(safeStartUrl, '_blank', 'noopener,noreferrer');
          if (!w) {
            window.open(safeStartUrl, '_system');
          }
        }
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top Back Bar */}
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
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#C4A8FF] uppercase tracking-wider">
              {categoryTitle}
            </div>
            <h1 className="text-lg sm:text-2xl font-bold text-white truncate">
              {task.title}
            </h1>
          </div>
        </div>
        <div className="px-3 py-1.5 rounded-full bg-[#3A280A] border border-[#F5B727]/55 font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FFE066] inline-flex items-center gap-1 shrink-0">
          <Coins className="h-3.5 w-3.5" />
          <span>{task.rewardLabel || `+${formatCoins(task.rewardCoins)}`}</span>
        </div>
      </div>

      {/* Live Schedule Timer Banner for WB & TG */}
      {isTimedCategory && scheduleStatus && (
        <div
          className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
            scheduleStatus.isOpen
              ? 'bg-[#10221E] border-[#34D399]/30'
              : 'bg-[#22141B] border-[#F87171]/30'
          }`}
        >
          <div className="flex items-start gap-3">
            <Clock
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                scheduleStatus.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'
              }`}
            />
            <div>
              <div className="text-sm font-semibold text-[#F6F4FA]">
                {scheduleStatus.reason}
              </div>
              <div className="text-xs text-[#B4ABCA] mt-0.5">{scheduleStatus.windowLabel}</div>
            </div>
          </div>
          <div
            className={`font-mono tabular-nums text-xs sm:text-sm font-semibold whitespace-nowrap ${
              scheduleStatus.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'
            }`}
          >
            {scheduleStatus.countdownLabel}
          </div>
        </div>
      )}

      {/* Task Image */}
      {imageSrc && (
        <div className="rounded-2xl overflow-hidden hairline-border bg-[#110E19]">
          <img
            src={imageSrc}
            alt={`${task.title} preview`}
            referrerPolicy="no-referrer"
            className="w-full max-h-[340px] object-cover"
          />
        </div>
      )}

      {/* Task Video Guide (Lazy tap-to-play for mobile stability) */}
      {parsedVideo.kind !== 'none' && (
        <div className="rounded-2xl overflow-hidden hairline-border bg-[#0D061C]">
          {showVideo ? (
            parsedVideo.kind === 'youtube' || parsedVideo.kind === 'drive' ? (
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={parsedVideo.embedUrl}
                  title={`${task.title} video guide`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            ) : parsedVideo.kind === 'external' || videoFailed ? (
              <div className="p-5 text-center space-y-2.5">
                <p className="text-xs text-[#FCA5A5]">
                  {videoFailed
                    ? 'Video load nahi hua. Direct link se dekhein:'
                    : 'Video bahar player me open hoga:'}
                </p>
                <a
                  href={buildExternalLaunchHref(videoSrc)}
                  target="_blank"
                  rel="noopener noreferrer external"
                  onClick={(e) => {
                    if (isNativeCapacitorApp()) {
                      e.preventDefault();
                      void openExternalUrlNative(videoSrc).then((opened) => {
                        if (!opened) {
                          const w = window.open(videoSrc, '_blank', 'noopener,noreferrer');
                          if (!w) window.open(videoSrc, '_system');
                        }
                      });
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl gold-gradient-bg text-[#1A0D02] text-xs font-bold"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Open Video</span>
                </a>
              </div>
            ) : (
              <video
                src={parsedVideo.embedUrl}
                controls
                autoPlay
                playsInline
                preload="none"
                onError={() => setVideoFailed(true)}
                className="w-full max-h-[360px] bg-black"
              />
            )
          ) : (
            <button
              type="button"
              onClick={() => setShowVideo(true)}
              className="w-full py-8 px-4 bg-[#120926] flex flex-col items-center justify-center gap-2.5 hover:bg-[#1B0E38] transition-colors cursor-pointer"
            >
              <span className="h-14 w-14 rounded-full gold-gradient-bg flex items-center justify-center text-[#1A0D02]">
                <Play className="h-6 w-6 fill-current ml-0.5" />
              </span>
              <span className="text-sm font-bold text-white">Tap to Play Video Guide</span>
            </button>
          )}
        </div>
      )}

      {/* Voice Guide Audio Player */}
      {voiceSrc && (
        <div className="rounded-2xl p-4 bg-[#0D211C] border border-[#34D399]/35 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#6EE7B7]">
            <Volume2 className="h-4 w-4" />
            <span>Voice Guide — Task start karne se pehle sun lein</span>
          </div>
          <audio src={voiceSrc} controls preload="metadata" className="w-full h-10" />
        </div>
      )}

      {/* LIVE STATUS VIEW (After Submission) */}
      {submission && !isRetrying ? (
        <div className="space-y-5">
          <Card
            variant="hero"
            className={`p-5 sm:p-6 ${
              submission.status === 'approved'
                ? 'border-[#34D399]/40'
                : submission.status === 'rejected'
                  ? 'border-[#F87171]/40'
                  : 'border-[#FBBF24]/40'
            }`}
          >
            <div className="flex items-start gap-4">
              <div
                className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  submission.status === 'approved'
                    ? 'bg-[#133229] text-[#34D399]'
                    : submission.status === 'rejected'
                      ? 'bg-[#3A161F] text-[#FCA5A5]'
                      : 'bg-[#362811] text-[#FBBF24]'
                }`}
              >
                {submission.status === 'approved' ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : submission.status === 'rejected' ? (
                  <XCircle className="h-6 w-6" />
                ) : (
                  <Clock className="h-6 w-6" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-[#F6F4FA]">
                  {submission.status === 'approved'
                    ? 'Task Approved'
                    : submission.status === 'rejected'
                      ? 'Submission Rejected'
                      : 'Review in Progress'}
                </h2>
                <p className="mt-1 text-sm text-[#B4ABCA] leading-relaxed">
                  {submission.status === 'approved'
                    ? `Exact reward of +${formatCoins(submission.rewardCoins)} coins has been credited to your wallet balance automatically.`
                    : submission.status === 'rejected'
                      ? submission.adminNote || 'This submission did not pass review. Please check rules for future tasks.'
                      : 'Keep this screen open — any live instructions, rules, or copyable text for your task will appear here automatically without refreshing.'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#867D9B]">
                  <span className="font-mono tabular-nums">ID: {submission.id.slice(-8)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Submitted {formatRelativeDate(submission.createdAt)}</span>
                  {submission.mobileNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Mobile: {submission.mobileNumber}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className={submission.okayClicked ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                    {submission.okayClicked ? 'Okay clicked' : 'Awaiting Okay'}
                  </span>
                </div>
                {submissionProofSrc && (
                  <button
                    type="button"
                    onClick={() => setZoomImageUrl(submissionProofSrc)}
                    className="mt-3 inline-flex items-center gap-2 rounded-xl border border-purple-400/30 bg-[#0D061C] p-1.5 pr-3 text-xs text-[#E9D5FF] cursor-pointer hover:border-[#F5B727]/60"
                  >
                    <img
                      src={submissionProofSrc}
                      alt="Submitted proof screenshot"
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                    <span>View Uploaded Screenshot</span>
                  </button>
                )}
                {submission.status === 'rejected' && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setRetryingRejected(true);
                        setHasStartedTask(false);
                        setProofImageUrl('');
                        setProofText('');
                        setMobileNumber('');
                        setError(null);
                        try {
                          window.localStorage.removeItem(`minix_started_task_${task.id}`);
                        } catch {
                          // ignore storage errors
                        }
                      }}
                      className="min-h-[44px] px-5 rounded-xl gold-gradient-bg text-[#1A0D02] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-105 transition-all"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Try Task Again</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Admin Live Message, Rules & Copyable Text */}
          {(submission.adminMessage ||
            submission.adminRules ||
            submission.copyableText ||
            submission.messages.length > 0) && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#F6F4FA]">
                <MessageSquare className="h-4 w-4 text-[#F0D27D]" />
                <span>Live Task Instructions</span>
              </div>

              {submission.adminMessage && (
                <div className="rounded-xl bg-[#1A1328] hairline-gold p-4 text-sm text-[#F6F4FA] leading-relaxed whitespace-pre-wrap">
                  {submission.adminMessage}
                </div>
              )}

              {submission.adminRules && (
                <div className="rounded-xl bg-[#0D0A14] hairline-border p-4">
                  <div className="text-xs font-semibold text-[#B79CED] mb-1.5">Rules</div>
                  <p className="text-sm text-[#B4ABCA] leading-relaxed whitespace-pre-wrap">
                    {submission.adminRules}
                  </p>
                </div>
              )}

              {submission.copyableText && (
                <div className="rounded-xl bg-[#0D0A14] hairline-gold p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#867D9B]">Copyable Text / Combo</div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-[#F0D27D] break-all">
                      {submission.copyableText}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopy(submission.copyableText!)}
                    leftIcon={
                      copiedText === submission.copyableText ? (
                        <Check className="h-4 w-4 text-[#34D399]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )
                    }
                  >
                    {copiedText === submission.copyableText ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              )}

              {/* Message History */}
              {submission.messages.length > 1 && (
                <div className="pt-3 border-t border-white/[0.06] space-y-2">
                  <div className="text-xs font-medium text-[#867D9B]">Message History</div>
                  {submission.messages.map((msg) => (
                    <div key={msg.id} className="text-xs text-[#B4ABCA] flex items-start justify-between gap-3 py-1.5">
                      <span className="leading-relaxed">{msg.text}</span>
                      <span className="text-[#867D9B] whitespace-nowrap shrink-0">
                        {formatTimeShort(msg.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Okay Button */}
              {submission.status === 'pending' && (
                <Button
                  variant={submission.okayClicked ? 'secondary' : 'primary'}
                  size="lg"
                  fullWidth
                  isLoading={okayLoading}
                  disabled={submission.okayClicked}
                  onClick={handleOkay}
                  leftIcon={
                    submission.okayClicked ? (
                      <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                    ) : undefined
                  }
                >
                  {submission.okayClicked
                    ? 'Okay Confirmed — Verification in Progress'
                    : 'Okay, I Understood'}
                </Button>
              )}
            </Card>
          )}

          {/* Show waiting state before instructions arrive */}
          {submission.status === 'pending' &&
            !submission.adminMessage &&
            !submission.adminRules &&
            !submission.copyableText && (
              <Card variant="subtle" className="text-center py-8">
                <p className="text-sm text-[#B4ABCA]">
                  Your submission has been received. Please wait while we verify and send your update.
                </p>
              </Card>
            )}
        </div>
      ) : (
        /* PRE-SUBMISSION VIEW */
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {isRetrying && submission && (
            <div className="rounded-2xl p-4 bg-[#2C1D09] border border-[#FBBF24]/45 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="h-4 w-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <div className="text-xs text-[#FDE68A] leading-relaxed">
                  <div className="font-bold text-[#FFE066]">
                    Re-Submitting Rejected Task
                  </div>
                  <p className="mt-0.5 text-[#FDE68A]/90">
                    {submission.adminNote
                      ? `Reason: ${submission.adminNote}`
                      : 'Pehle submission reject hua tha. Sahi screenshot/proof ke saath dobara submit karein.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRetryingRejected(false);
                  setError(null);
                }}
                className="text-xs font-semibold text-[#FDE68A] hover:text-white underline shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#F6F4FA]">
                <Coins className="h-4 w-4 text-[#F0D27D]" />
                <span>Reward: {formatCoins(task.rewardCoins)} Coins</span>
              </div>
              {task.appSubType && (
                <span className="text-xs text-[#B79CED]">{task.appSubType}</span>
              )}
            </div>

            {singleRulesText && (
              <div className="rounded-xl bg-[#0D0A14] hairline-border p-4">
                <div className="text-xs font-semibold text-[#F0D27D] mb-1.5">Rules</div>
                <p className="text-sm text-[#E4DDF5] leading-relaxed whitespace-pre-wrap">
                  {singleRulesText}
                </p>
              </div>
            )}

            {/* App Task Start Link — always required & opens outside the app */}
            {task.category === 'app' && (
              <div className="space-y-2 pt-1">
                {safeStartUrl ? (
                  <>
                    <a
                      href={safeStartUrl}
                      target="_blank"
                      rel="noopener noreferrer external"
                      onClick={handleStartTaskClick}
                      className={`w-full min-h-[52px] px-5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all ${
                        hasStartedTask
                          ? 'bg-[#102A22] border border-[#34D399]/55 text-[#6EE7B7] hover:brightness-110'
                          : 'gold-gradient-bg text-[#1A0D02] shadow-[0_8px_22px_-8px_rgba(245,183,39,0.85)] hover:brightness-105'
                      }`}
                    >
                      {hasStartedTask ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Task Started — Open Link Again</span>
                          <ExternalLink className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 fill-current" />
                          <span>Start Task</span>
                          <ExternalLink className="h-4 w-4" />
                        </>
                      )}
                    </a>
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-[11px] text-[#B4ABCA]">
                        {isPlayStoreOffer ? 'Opens Google Play Store' : 'Opens outside MINI X'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(safeStartUrl)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C4A8FF] hover:text-[#FFE066] cursor-pointer transition-colors"
                      >
                        {copiedText === safeStartUrl ? (
                          <Check className="h-3 w-3 text-[#34D399]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedText === safeStartUrl ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl p-3.5 bg-[#2B1218] border border-[#F87171]/35 flex items-start gap-2.5 text-xs text-[#FCA5A5]">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Is task me Start Link set nahi hai. Admin panel me Edit karke Start Link save karein.
                    </span>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Copy Task Content Box */}
          {task.category === 'copy' && task.copyableText && (
            <div className="rounded-3xl p-5 purple-card-surface space-y-3">
              <div className="text-xs font-semibold text-[#E9D5FF]">Copy This Number / Text</div>
              <div className="rounded-2xl bg-[#0D061C] border-2 border-dashed border-[#F5B727]/85 p-4 flex items-center justify-between gap-3">
                <div className="font-mono text-lg sm:text-xl font-bold text-[#FFE066] break-all flex-1">
                  {task.copyableText}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(task.copyableText!)}
                  className="h-11 px-4 rounded-xl bg-[#3B1980] border border-purple-300/45 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#5B21B6] cursor-pointer shrink-0"
                >
                  {copiedText === task.copyableText ? (
                    <Check className="h-4 w-4 text-[#34D399]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedText === task.copyableText ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Optional Mobile Number Field (Strictly shown only when requireMobile is ON) */}
          {task.requireMobile && (
            <div>
              <label
                htmlFor="task-mobile-input"
                className="block text-xs font-medium text-[#B4ABCA] mb-1.5"
              >
                Mobile Number (Required for this task)
              </label>
              <div className="relative">
                <Phone className="h-4 w-4 text-[#867D9B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="task-mobile-input"
                  type="tel"
                  inputMode="numeric"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="Enter 10-digit mobile number"
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#110E19] hairline-border text-sm font-mono tabular-nums text-[#F6F4FA] placeholder:text-[#6B6280] focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {/* Demo Screenshot Example (so user knows exact last-page screenshot to upload) */}
          {demoScreenshotSrc && (
            <div className="rounded-2xl p-4 bg-[#140B2D] border border-[#F5B727]/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#FFE066]">
                    Demo Screenshot (Is tarah ka screenshot upload karein)
                  </div>
                  <p className="text-[11px] text-[#C3B8DE] mt-0.5">
                    Task complete karke last page ka aisa hi screenshot lein. Zoom karne ke liye image par tap karein.
                  </p>
                </div>
                <ZoomIn className="h-4 w-4 text-[#FFE066] shrink-0" />
              </div>
              <button
                type="button"
                onClick={() => setZoomImageUrl(demoScreenshotSrc)}
                className="w-full rounded-xl overflow-hidden border border-purple-300/25 bg-[#090514] cursor-pointer"
              >
                <img
                  src={demoScreenshotSrc}
                  alt="Demo screenshot example"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[260px] object-contain"
                />
              </button>
            </div>
          )}

          {/* Locked Proof Upload & Submit until Start Task is clicked */}
          {!isProofUnlocked ? (
            <div className="rounded-2xl p-5 bg-[#120A28] border border-dashed border-[#F5B727]/45 text-center space-y-2">
              <div className="h-11 w-11 rounded-full bg-[#3A280A] border border-[#F5B727]/45 text-[#FFE066] flex items-center justify-center mx-auto">
                <Lock className="h-5 w-5" />
              </div>
              <div className="text-sm font-bold text-white">
                Pehle &quot;Start Task&quot; button click karein
              </div>
              <p className="text-xs text-[#C3B8DE] leading-relaxed">
                Task start karne ke baad yahan Proof Screenshot upload aur Confirm &amp; Submit button unlock ho jayega.
              </p>
            </div>
          ) : (
            <>
              {/* User Proof Screenshot Upload */}
              {showProofScreenshotInput && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#E9D5FF]">
                    Upload Proof Screenshot {task.requireProof ? '(Gallery)' : '(Optional)'}
                  </div>
                  {proofImageUrl ? (
                    <div className="relative rounded-2xl overflow-hidden border border-[#34D399]/45 bg-[#090514]">
                      <img
                        src={proofImageUrl}
                        alt="Your proof screenshot"
                        onClick={() => setZoomImageUrl(proofImageUrl)}
                        className="w-full max-h-56 object-contain cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setProofImageUrl('')}
                        aria-label="Remove proof screenshot"
                        className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-black/75 border border-white/25 text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="w-full min-h-[54px] rounded-2xl bg-[#120A28] border border-dashed border-[#A855F7]/65 flex items-center justify-center gap-2 text-sm font-semibold text-[#E9D5FF] cursor-pointer hover:border-[#F5B727]/75 transition-colors">
                      <ImagePlus className="h-4 w-4 text-[#FFE066]" />
                      <span>
                        {processingProofImg
                          ? 'Preparing Screenshot…'
                          : 'Select Screenshot from Gallery'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleSelectProofScreenshot}
                        className="hidden"
                        disabled={processingProofImg}
                      />
                    </label>
                  )}
                </div>
              )}

              {/* App Task Proof Input */}
              {task.requireProof && (
                <div>
                  <label
                    htmlFor="task-proof-input"
                    className="block text-xs font-medium text-[#B4ABCA] mb-1.5"
                  >
                    {task.proofLabel || 'Completion Proof (Username / Reference ID)'}
                  </label>
                  <textarea
                    id="task-proof-input"
                    rows={1}
                    value={proofText}
                    onChange={(e) => setProofText(e.target.value.replace(/[\r\n]+/g, ' '))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    autoComplete="on"
                    autoCorrect="on"
                    spellCheck={true}
                    autoCapitalize="sentences"
                    enterKeyHint="done"
                    placeholder="Enter proof details (ya upar screenshot upload karein)"
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#110E19] hairline-border text-sm leading-[22px] text-[#F6F4FA] placeholder:text-[#6B6280] focus:border-[#D4AF37] resize-none overflow-x-auto whitespace-nowrap"
                  />
                </div>
              )}

              {windowClosed && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#27161E] border border-[#F87171]/30 text-xs text-[#FCA5A5]">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    This task is closed right now. {scheduleStatus?.windowLabel}.
                  </span>
                </div>
              )}

              {error && (
                <div
                  className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#2B1218] border border-[#F87171]/30 text-xs text-[#FCA5A5]"
                  role="alert"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || processingProofImg || windowClosed}
                className="w-full min-h-[54px] rounded-2xl violet-cta-bg text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                <span>
                  {windowClosed
                    ? 'Currently Closed'
                    : submitting
                      ? 'Submitting…'
                      : isRetrying
                        ? 'Confirm & Re-Submit'
                        : 'Confirm & Submit'}
                </span>
              </button>
            </>
          )}
        </form>
      )}

      {/* Fullscreen Image Zoom Modal */}
      {zoomImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 p-4 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            aria-label="Close image preview"
            className="fixed top-5 right-5 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Full screenshot preview"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] object-contain rounded-xl border border-white/15"
          />
        </div>
      )}
    </div>
  );
};
