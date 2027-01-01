import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Send,
  Upload,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { formatCoins, formatRelativeDate, formatTimeShort } from '../../services/currency';
import {
  extractHelpVideoDocId,
  isHelpVideoDocRef,
  isLikelyVideoUrl,
  normalizeStartUrl,
  parseVideoSource,
  toSafeMediaUrl,
} from '../../services/externalLinks';
import {
  loadHelpVideoDoc,
  saveHelpVideoDoc,
  uploadTaskMedia,
} from '../../services/firestoreService';
import {
  compressImageToDataUrl,
  encodeVideoFileToDataUrl,
} from '../../services/mediaService';
import { evaluateScheduleWindow, type ScheduleWindow } from '../../services/schedule';
import type { LiveSession, LiveTaskConfig } from '../../types/models';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/StateViews';

interface LiveReplyAdminSectionProps {
  category: 'wb' | 'tg';
  config: LiveTaskConfig;
  schedule: ScheduleWindow;
  sessions: LiveSession[];
  onSaveConfigAndSchedule: (config: LiveTaskConfig, schedule: ScheduleWindow) => Promise<void>;
  onSendCode: (params: {
    sessionId: string;
    userId: string;
    category: 'wb' | 'tg';
    code: string;
    note?: string;
  }) => Promise<void>;
  onSendNumberAndMsg: (params: {
    sessionId: string;
    userId: string;
    category: 'wb' | 'tg';
    numberText: string;
    bottomMessage: string;
  }) => Promise<void>;
  onDecideSession: (params: {
    sessionId: string;
    decision: 'approved' | 'rejected';
    adminNote?: string;
  }) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const LiveReplyAdminSection: React.FC<LiveReplyAdminSectionProps> = ({
  category,
  config,
  schedule,
  sessions,
  onSaveConfigAndSchedule,
  onSendCode,
  onSendNumberAndMsg,
  onDecideSession,
  onNotify,
}) => {
  const [title, setTitle] = useState(config.title);
  const [rewardStr, setRewardStr] = useState(config.rewardCoins.toFixed(2));
  const [requireMobile, setRequireMobile] = useState(config.requireMobile);
  const [mediaUrl, setMediaUrl] = useState(config.demoMediaUrl);
  const [mediaType, setMediaType] = useState<'none' | 'video' | 'image'>(config.demoMediaType);
  const [rulesText, setRulesText] = useState(config.rulesText);
  const [sched, setSched] = useState<ScheduleWindow>(schedule);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resolvedDocVideoUrl, setResolvedDocVideoUrl] = useState('');
  const [videoNotice, setVideoNotice] = useState<string | null>(null);
  const dirtyRef = useRef(false);
  const markDirty = () => {
    dirtyRef.current = true;
  };

  // Per-session draft inputs
  const [codeDrafts, setCodeDrafts] = useState<Record<string, { code: string; note: string }>>({});
  const [numDrafts, setNumDrafts] = useState<Record<string, { num: string; msg: string }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'active' | 'approved' | 'rejected'>('active');

  const label = category === 'wb' ? 'WB Task' : 'TG Task';
  const liveStatus = evaluateScheduleWindow(sched);

  const filteredSessions = sessions.filter((s) =>
    filterTab === 'active'
      ? s.status === 'active'
      : filterTab === 'approved'
        ? s.status === 'approved'
        : s.status === 'rejected',
  );

  useEffect(() => {
    dirtyRef.current = false;
    setTitle(config.title);
    setRewardStr(config.rewardCoins.toFixed(2));
    setRequireMobile(config.requireMobile);
    setMediaUrl(config.demoMediaUrl);
    setMediaType(config.demoMediaType);
    setRulesText(config.rulesText);
    setSched(schedule);
    setCodeDrafts({});
    setNumDrafts({});
    setFilterTab('active');
    // Reset only when switching between WB and TG categories
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  // Keep form synced with Firestore settings when snapshot arrives before admin starts editing
  useEffect(() => {
    if (dirtyRef.current) return;
    setTitle(config.title);
    setRewardStr(config.rewardCoins.toFixed(2));
    setRequireMobile(config.requireMobile);
    setMediaUrl(config.demoMediaUrl);
    setMediaType(config.demoMediaType);
    setRulesText(config.rulesText);
    setSched(schedule);
  }, [config, schedule]);

  // Resolve small gallery video stored in dedicated Firestore doc when previewing
  useEffect(() => {
    const docId = extractHelpVideoDocId(mediaUrl);
    if (!docId) {
      setResolvedDocVideoUrl('');
      return;
    }
    let cancelled = false;
    void loadHelpVideoDoc(docId).then((url) => {
      if (!cancelled) setResolvedDocVideoUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [mediaUrl]);

  const applyPastedOrTypedMediaUrl = (raw: string) => {
    markDirty();
    const cleaned = raw.replace(/[\r\n]+/g, '').trim();
    setMediaUrl(cleaned);
    if (!cleaned) {
      setMediaType('none');
      return;
    }
    if (isLikelyVideoUrl(cleaned)) {
      setMediaType('video');
    } else if (/\.(jpg|jpeg|png|webp|gif|svg)(\?|$)/i.test(cleaned)) {
      setMediaType('image');
    } else if (mediaType === 'none') {
      setMediaType('video');
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVideoNotice(null);
    setUploading(true);
    try {
      if (file.type.startsWith('image/')) {
        const compressed = await compressImageToDataUrl(file, {
          maxDim: 820,
          quality: 0.65,
          maxChars: 170_000,
        });
        markDirty();
        setMediaUrl(compressed);
        setMediaType('image');
        onNotify(`Shared ${label} guide image ready! Click Save Settings to publish.`, 'success');
      } else if (file.type.startsWith('video/')) {
        // 1) Try Firebase Storage first (supports full-size videos when Blaze Storage is enabled)
        try {
          const url = await uploadTaskMedia(file, `${category}_demo`);
          markDirty();
          setMediaUrl(url);
          setMediaType('video');
          onNotify(`Shared ${label} video uploaded! Click Save Settings to publish.`, 'success');
        } catch (storageErr) {
          // 2) Free Spark plan fallback: save short gallery clip (<= 550 KB) into dedicated Firestore doc
          if (file.size <= 550_000) {
            const dataUrl = await encodeVideoFileToDataUrl(file, 550_000);
            const docRefStr = await saveHelpVideoDoc(
              category,
              dataUrl,
              file.type || 'video/mp4',
              file.size,
            );
            markDirty();
            setResolvedDocVideoUrl(dataUrl);
            setMediaUrl(docRefStr);
            setMediaType('video');
            onNotify(
              `Gallery video ready! Click "Save Settings" to publish for all ${label} users.`,
              'success',
            );
          } else {
            const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
            const msg = `Selected video size ${sizeMb} MB hai. Free Spark plan par direct gallery video limit 550 KB hai (Firebase Storage Blaze required for larger videos). Is video ko compress karke <550 KB me upload karein, ya YouTube (Unlisted) / Google Drive par upload karke link upar paste karein.`;
            setVideoNotice(msg);
            onNotify(
              storageErr instanceof Error && storageErr.message.includes('Storage')
                ? `Video ${sizeMb} MB badi hai — compress karein (<550 KB) ya YouTube/Drive link paste karein.`
                : msg,
              'error',
            );
          }
        }
      } else {
        onNotify('Sirf image ya video file select karein.', 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setVideoNotice(msg);
      onNotify(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    const parsedReward = Number.parseFloat(rewardStr);
    if (Number.isNaN(parsedReward) || parsedReward <= 0) {
      onNotify('Enter a valid fractional coin amount.', 'error');
      return;
    }
    const rawMedia = mediaUrl.trim();
    let finalMediaUrl = '';
    let finalMediaType: 'none' | 'video' | 'image' = 'none';
    if (rawMedia) {
      if (rawMedia.startsWith('data:image/')) {
        finalMediaUrl = rawMedia;
        finalMediaType = 'image';
      } else if (isHelpVideoDocRef(rawMedia)) {
        finalMediaUrl = rawMedia;
        finalMediaType = 'video';
      } else {
        const normalized = normalizeStartUrl(rawMedia);
        if (!normalized) {
          onNotify(
            'Demo video/image link valid nahi hai. Sahi link paste karein (e.g. YouTube, Google Drive ya direct MP4 link).',
            'error',
          );
          return;
        }
        finalMediaUrl = normalized;
        if (mediaType === 'image' && !isLikelyVideoUrl(normalized)) {
          finalMediaType = 'image';
        } else {
          finalMediaType =
            mediaType !== 'none'
              ? isLikelyVideoUrl(normalized)
                ? 'video'
                : mediaType
              : isLikelyVideoUrl(normalized)
                ? 'video'
                : 'image';
        }
      }
    }
    const clampHour = (val: number) => Math.min(23, Math.max(0, Math.floor(Number(val) || 0)));
    const safeSched: ScheduleWindow = {
      ...sched,
      startHour: clampHour(sched.startHour),
      endHour: clampHour(sched.endHour),
    };
    setSched(safeSched);
    setMediaUrl(finalMediaUrl);
    setMediaType(finalMediaType);
    setSaving(true);
    try {
      await onSaveConfigAndSchedule(
        {
          title: title.trim() || label,
          rewardCoins: Math.round((parsedReward + Number.EPSILON) * 100) / 100,
          requireMobile,
          demoMediaUrl: finalMediaUrl,
          demoMediaType: finalMediaType,
          rulesText: rulesText.trim(),
        },
        safeSched,
      );
      dirtyRef.current = false;
      onNotify(`${label} settings & Help video saved live for all users!`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const effectivePreviewVideoSrc = isHelpVideoDocRef(mediaUrl)
    ? resolvedDocVideoUrl
    : mediaUrl;
  const previewVideo =
    mediaType === 'video'
      ? parseVideoSource(effectivePreviewVideoSrc)
      : { kind: 'none' as const, embedUrl: '', externalUrl: '' };
  const previewImage = mediaType === 'image' ? toSafeMediaUrl(mediaUrl) : '';

  const stageLabel = (stage: LiveSession['stage']) => {
    switch (stage) {
      case 'awaiting_code':
        return 'Step 2 → Send Code';
      case 'code_sent':
        return 'Step 3 → Code Sent (Waiting User)';
      case 'awaiting_number_msg':
        return 'Step 4 → Send Number + Msg';
      case 'number_msg_sent':
        return 'Step 4 → Sent (Waiting User)';
      case 'awaiting_approval':
        return 'Step 5 → Ready to Approve';
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Rejected';
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Shared Config + Single Video + Timer */}
      <Card className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[#F6F4FA]">
              {label} Live Reply & Shared Settings
            </h1>
            <p className="text-xs text-[#B4ABCA] mt-0.5">
              1 shared video & reward applies to every {label} user automatically.
            </p>
          </div>
          <Button variant="primary" size="sm" isLoading={saving} onClick={handleSave}>
            Save Settings
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#867D9B] mb-1">Task Heading</label>
            <textarea
              rows={1}
              value={title}
              onChange={(e) => {
                markDirty();
                setTitle(e.target.value.replace(/[\r\n]+/g, ' '));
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
              autoCapitalize="sentences"
              enterKeyHint="done"
              className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-[#0D0A14] hairline-border text-sm leading-[20px] text-[#F6F4FA] resize-none overflow-x-auto whitespace-nowrap"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#867D9B] mb-1">Reward per Task (Coins)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={rewardStr}
              onChange={(e) => {
                markDirty();
                setRewardStr(e.target.value);
              }}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
            />
          </div>
        </div>

        {/* Single Shared Video / Image */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-[11px] text-[#867D9B]">
              Shared Demo Video or Image (YouTube / Shorts / Google Drive / MP4 / Gallery Image)
            </label>
            <button
              type="button"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (text.trim()) {
                    applyPastedOrTypedMediaUrl(text);
                    onNotify('Link paste ho gaya! Preview check karke Save Settings dabayein.', 'success');
                  } else {
                    onNotify('Clipboard khali hai.', 'info');
                  }
                } catch {
                  onNotify('Box par long-press karke Paste karein.', 'info');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24134A] border border-purple-400/35 text-[11px] font-bold text-[#FFE066] cursor-pointer hover:border-[#F5B727]/65"
            >
              <ClipboardPaste className="h-3 w-3" />
              <span>Paste Link</span>
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={1}
              value={mediaUrl.startsWith('data:') || isHelpVideoDocRef(mediaUrl) ? '' : mediaUrl}
              onChange={(e) => {
                setVideoNotice(null);
                applyPastedOrTypedMediaUrl(e.target.value);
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
              placeholder={
                isHelpVideoDocRef(mediaUrl)
                  ? 'Gallery video attached (paste URL to replace)'
                  : mediaUrl.startsWith('data:')
                    ? 'Gallery image attached (paste URL to replace)'
                    : 'Paste YouTube, Drive, or MP4 video URL…'
              }
              className="flex-1 min-h-[42px] px-3 py-2.5 rounded-xl bg-[#0D0A14] hairline-border text-xs leading-[20px] text-[#F6F4FA] resize-none overflow-x-auto whitespace-nowrap"
            />
            <select
              value={mediaType}
              onChange={(e) => {
                markDirty();
                setMediaType(e.target.value as 'none' | 'video' | 'image');
              }}
              className="min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-xs text-[#F6F4FA]"
            >
              <option value="video">Video</option>
              <option value="image">Image</option>
              <option value="none">None</option>
            </select>
            <label className="min-h-[42px] px-3.5 rounded-xl bg-[#23163A] hairline-gold text-xs font-medium text-[#F0D27D] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading…' : 'Upload Video / Image'}</span>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>
          </div>
          {videoNotice && (
            <div className="rounded-xl p-3 bg-[#33220A] border border-[#F5B727]/45 text-xs text-[#FDE68A] leading-relaxed">
              {videoNotice}
            </div>
          )}
          <p className="text-[11px] text-[#9E94B8] leading-relaxed">
            Gallery se direct <span className="text-[#F0D27D]">Image</span> ya chhoti <span className="text-[#F0D27D]">Video (≤550 KB)</span> upload ho jayegi. Badi video ke liye <span className="text-[#F0D27D]">YouTube / Shorts / Google Drive</span> link paste karein (ya Blaze Storage enable karein). Save Settings dabana na bhulein.
          </p>
          {mediaUrl && mediaType !== 'none' && (
            <div className="space-y-2.5 rounded-2xl p-3 bg-[#0D0A14] border border-purple-400/25">
              <div className="flex items-center justify-between gap-2 text-xs text-[#34D399]">
                <div className="flex items-center gap-2 min-w-0">
                  {mediaType === 'video' ? (
                    <Video className="h-4 w-4 shrink-0" />
                  ) : (
                    <ImageIcon className="h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate">
                    {mediaType === 'video'
                      ? isHelpVideoDocRef(mediaUrl)
                        ? 'Gallery video attached — plays inside Help modal'
                        : previewVideo.kind === 'youtube'
                          ? 'YouTube video detected — plays in Help modal'
                          : previewVideo.kind === 'drive'
                            ? 'Google Drive video detected — plays in Help modal'
                            : previewVideo.kind === 'external'
                              ? 'External video link — opens outside app'
                              : 'Direct video ready for Help modal'
                      : `Guide image ready for all ${label} screens`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setMediaUrl('');
                    setResolvedDocVideoUrl('');
                    setVideoNotice(null);
                    setMediaType('none');
                  }}
                  aria-label="Remove shared media"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 text-[#FCA5A5] hover:bg-white/15 cursor-pointer shrink-0 text-[11px]"
                >
                  <X className="h-3 w-3" />
                  <span>Remove</span>
                </button>
              </div>

              {mediaType === 'video' && (previewVideo.kind === 'youtube' || previewVideo.kind === 'drive') && (
                <div className="rounded-xl overflow-hidden bg-black aspect-video border border-[#F5B727]/30">
                  <iframe
                    src={previewVideo.embedUrl}
                    title={`${label} help video preview`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
              )}

              {mediaType === 'video' && previewVideo.kind === 'direct' && (
                <div className="rounded-xl overflow-hidden bg-black border border-[#F5B727]/30">
                  <video
                    src={previewVideo.embedUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-52 bg-black"
                  />
                </div>
              )}

              {mediaType === 'video' && previewVideo.kind === 'external' && (
                <a
                  href={previewVideo.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer external"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFE066] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Preview link in browser</span>
                </a>
              )}

              {mediaType === 'image' && previewImage && (
                <img
                  src={previewImage}
                  alt={`${label} guide preview`}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-52 object-contain rounded-xl bg-black/40 border border-white/10"
                />
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] text-[#867D9B] mb-1">Instructions shown on Screen 1</label>
          <textarea
            rows={2}
            value={rulesText}
            onChange={(e) => {
              markDirty();
              setRulesText(e.target.value);
            }}
            autoComplete="on"
            autoCorrect="on"
            spellCheck={true}
            autoCapitalize="sentences"
            className="w-full p-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
          />
        </div>

        {/* Schedule Timer Controls */}
        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#F6F4FA]">Daily Timer Schedule</span>
            <span className={liveStatus.isOpen ? 'text-[#34D399]' : 'text-[#FCA5A5]'}>
              {liveStatus.reason} · {liveStatus.windowLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-[#867D9B] mb-1">Start Hour (0-23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={sched.startHour}
                onChange={(e) => {
                  markDirty();
                  const n = Math.min(23, Math.max(0, Math.floor(Number(e.target.value) || 0)));
                  setSched({ ...sched, startHour: n });
                }}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#867D9B] mb-1">End Hour (0-23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={sched.endHour}
                onChange={(e) => {
                  markDirty();
                  const n = Math.min(23, Math.max(0, Math.floor(Number(e.target.value) || 0)));
                  setSched({ ...sched, endHour: n });
                }}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#867D9B] mb-1">Mode</label>
              <select
                value={sched.forceStatus}
                onChange={(e) => {
                  markDirty();
                  setSched({ ...sched, forceStatus: e.target.value as ScheduleWindow['forceStatus'] });
                }}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
              >
                <option value="auto">Auto Timer</option>
                <option value="open">Force Open</option>
                <option value="closed">Force Closed</option>
              </select>
            </div>
            <div className="flex flex-col justify-end gap-1.5 text-xs text-[#F6F4FA]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sched.openAllDaySunday}
                  onChange={(e) => {
                    markDirty();
                    setSched({ ...sched, openAllDaySunday: e.target.checked });
                  }}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Sunday 24h Open</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireMobile}
                  onChange={(e) => {
                    markDirty();
                    setRequireMobile(e.target.checked);
                  }}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Mobile Required</span>
              </label>
            </div>
          </div>
        </div>
      </Card>

      {/* Live Reply Queue */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#F6F4FA]">
            {label} Live Reply Queue ({filteredSessions.length})
          </h2>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#110E19] hairline-border">
            {(['active', 'approved', 'rejected'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                  filterTab === tab ? 'bg-[#23163A] text-[#F0D27D]' : 'text-[#867D9B]'
                }`}
              >
                {tab === 'active'
                  ? `Live (${sessions.filter((s) => s.status === 'active').length})`
                  : tab}
              </button>
            ))}
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5" />}
            title={`No ${filterTab} ${label} sessions right now`}
            description="As soon as a user enters their mobile number and taps Submit, they appear here live for instant code, number + message, and 1-minute approval."
          />
        ) : (
          <div className="space-y-3.5">
            {filteredSessions.map((session) => {
              const codeDraft = codeDrafts[session.id] ?? {
                code: session.adminCode || '',
                note: session.adminCodeNote || '',
              };
              const numDraft = numDrafts[session.id] ?? {
                num: session.adminNumber || '',
                msg: session.adminBottomMessage || '',
              };
              const isBusy = busyId === session.id;

              return (
                <Card key={session.id} className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#F6F4FA]">
                          {session.userName}
                        </span>
                        <span className="text-xs font-mono text-[#F0D27D]">
                          {session.mobileNumber || 'No mobile'}
                        </span>
                        <span className="text-xs text-[#867D9B]">
                          · +{formatCoins(session.rewardCoins)} coins
                        </span>
                      </div>
                      <div className="text-[11px] text-[#867D9B] mt-0.5">
                        {formatRelativeDate(session.createdAt)} {formatTimeShort(session.createdAt)} · {session.userEmail}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        session.stage === 'approved'
                          ? 'text-[#34D399]'
                          : session.stage === 'rejected'
                            ? 'text-[#FCA5A5]'
                            : session.stage === 'awaiting_approval'
                              ? 'text-[#F0D27D]'
                              : 'text-[#B79CED]'
                      }`}
                    >
                      {stageLabel(session.stage)}
                    </span>
                  </div>

                  {/* Step 3 Action: Send Code */}
                  {(session.stage === 'awaiting_code' || session.stage === 'code_sent') && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-[#867D9B] mb-1">
                          Send Code (Screen 3)
                        </label>
                        <input
                          value={codeDraft.code}
                          onChange={(e) =>
                            setCodeDrafts((prev) => ({
                              ...prev,
                              [session.id]: { ...codeDraft, code: e.target.value },
                            }))
                          }
                          placeholder="Enter code..."
                          className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-gold font-mono text-sm text-[#F0D27D]"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] text-[#867D9B] mb-1">
                          Short Note (Optional)
                        </label>
                        <textarea
                          rows={1}
                          value={codeDraft.note}
                          onChange={(e) =>
                            setCodeDrafts((prev) => ({
                              ...prev,
                              [session.id]: {
                                ...codeDraft,
                                note: e.target.value.replace(/[\r\n]+/g, ' '),
                              },
                            }))
                          }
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
                          placeholder="Copy this code and submit..."
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0D0A14] hairline-border text-sm leading-[22px] text-[#F6F4FA] resize-none overflow-x-auto whitespace-nowrap"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Button
                          variant="primary"
                          size="sm"
                          fullWidth
                          isLoading={isBusy}
                          disabled={!codeDraft.code.trim()}
                          onClick={async () => {
                            setBusyId(session.id);
                            try {
                              await onSendCode({
                                sessionId: session.id,
                                userId: session.userId,
                                category,
                                code: codeDraft.code,
                                note: codeDraft.note,
                              });
                              onNotify('Code sent live to user screen!', 'success');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Send failed.', 'error');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          leftIcon={<Send className="h-3.5 w-3.5" />}
                        >
                          {session.stage === 'code_sent' ? 'Update Code' : 'Send Code'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Step 4 Action: Send Number + Message Below */}
                  {(session.stage === 'awaiting_number_msg' ||
                    session.stage === 'number_msg_sent') && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] text-[#867D9B] mb-1">
                            Number (Screen 4)
                          </label>
                          <input
                            value={numDraft.num}
                            onChange={(e) =>
                              setNumDrafts((prev) => ({
                                ...prev,
                                [session.id]: { ...numDraft, num: e.target.value },
                              }))
                            }
                            placeholder="Enter number..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-gold font-mono text-sm text-[#F0D27D]"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] text-[#867D9B] mb-1">
                            Message Below Number
                          </label>
                          <textarea
                            rows={1}
                            value={numDraft.msg}
                            onChange={(e) =>
                              setNumDrafts((prev) => ({
                                ...prev,
                                [session.id]: {
                                  ...numDraft,
                                  msg: e.target.value.replace(/[\r\n]+/g, ' '),
                                },
                              }))
                            }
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
                            placeholder="Enter instructions shown below number..."
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0D0A14] hairline-border text-sm leading-[22px] text-[#F6F4FA] resize-none overflow-x-auto whitespace-nowrap"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <Button
                            variant="primary"
                            size="sm"
                            fullWidth
                            isLoading={isBusy}
                            disabled={!numDraft.num.trim()}
                            onClick={async () => {
                              setBusyId(session.id);
                              try {
                                await onSendNumberAndMsg({
                                  sessionId: session.id,
                                  userId: session.userId,
                                  category,
                                  numberText: numDraft.num,
                                  bottomMessage: numDraft.msg,
                                });
                                onNotify('Number & message sent live!', 'success');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Send failed.', 'error');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            leftIcon={<Send className="h-3.5 w-3.5" />}
                          >
                            Send Reply
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 5 Action: Approve (+0.20) or Reject */}
                  {session.stage === 'awaiting_approval' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div className="text-xs text-[#B4ABCA]">
                        Code: <span className="font-mono text-[#F6F4FA]">{session.adminCode}</span> · Number:{' '}
                        <span className="font-mono text-[#F6F4FA]">{session.adminNumber}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={isBusy}
                          onClick={async () => {
                            setBusyId(session.id);
                            try {
                              await onDecideSession({
                                sessionId: session.id,
                                decision: 'approved',
                              });
                              onNotify(
                                `Approved! +${formatCoins(session.rewardCoins)} coins credited automatically.`,
                                'success',
                              );
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Approval failed.', 'error');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          leftIcon={<CheckCircle2 className="h-4 w-4" />}
                        >
                          Approve (+{formatCoins(session.rewardCoins)})
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(session.id);
                            try {
                              await onDecideSession({
                                sessionId: session.id,
                                decision: 'rejected',
                                adminNote: 'Rejected by admin review.',
                              });
                              onNotify('Session rejected.', 'info');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Reject failed.', 'error');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          leftIcon={<XCircle className="h-4 w-4" />}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
