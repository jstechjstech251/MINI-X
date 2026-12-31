import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Clock,
  ImagePlus,
  Link2,
  Mic,
  Plus,
  Square,
  Star,
  Tag,
  Trash2,
  Upload,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { formatCoins } from '../../services/currency';
import { uploadTaskMedia } from '../../services/firestoreService';
import { normalizeStartUrl, toSafeMediaUrl } from '../../services/externalLinks';
import { compressImageToDataUrl, encodeAudioBlobToDataUrl } from '../../services/mediaService';
import type { AppTaskSection, RewardTask } from '../../types/models';
import { Button } from '../ui/Button';

const APP_SECTIONS: Array<{
  id: AppTaskSection;
  label: string;
  subType: 'App Download' | 'Profile Completion' | 'Other App Offers';
  desc: string;
}> = [
  {
    id: 'app_download',
    label: 'APP DOWNLOAD TASK',
    subType: 'App Download',
    desc: 'Install app, complete steps & submit screenshot / proof',
  },
  {
    id: 'review_earn',
    label: 'REVIEW AND EARN TASK',
    subType: 'Profile Completion',
    desc: 'Drop genuine review & submit screenshot / proof',
  },
  {
    id: 'follow_join',
    label: 'FOLLOW AND JOIN TASK',
    subType: 'Other App Offers',
    desc: 'Follow or join channel & submit screenshot / proof',
  },
];

function isSafeMediaInput(url: string): boolean {
  if (!url.trim()) return true;
  return Boolean(toSafeMediaUrl(url));
}

interface AdminAppTaskBuilderProps {
  tasks: RewardTask[];
  carouselSeconds: number;
  onSaveCarouselSeconds: (seconds: number) => Promise<void>;
  onSaveTask: (
    task: Omit<RewardTask, 'id' | 'createdAt' | 'completionsCount'> & {
      id?: string;
      createdAt?: string;
      completionsCount?: number;
    },
  ) => Promise<void>;
  onToggleTask: (taskId: string, isActive: boolean) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AdminAppTaskBuilder: React.FC<AdminAppTaskBuilderProps> = ({
  tasks,
  carouselSeconds,
  onSaveCarouselSeconds,
  onSaveTask,
  onToggleTask,
  onDeleteTask,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingIsActive, setEditingIsActive] = useState<boolean>(true);
  const [section, setSection] = useState<AppTaskSection>('app_download');
  const [title, setTitle] = useState('');
  const [rewardCoins, setRewardCoins] = useState('0.20');
  const [rewardLabel, setRewardLabel] = useState('');
  const [startLink, setStartLink] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [requireProof, setRequireProof] = useState(true);
  const [proofLabel, setProofLabel] = useState('Username / Screenshot ID');
  const [isTopTask, setIsTopTask] = useState(false);
  const [topTaskOrder, setTopTaskOrder] = useState('1');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Easy');
  const [timerInput, setTimerInput] = useState(String(carouselSeconds || 2));
  const [savingTimer, setSavingTimer] = useState(false);

  useEffect(() => {
    setTimerInput(String(carouselSeconds || 2));
  }, [carouselSeconds]);

  // Media URLs
  const [imageUrl, setImageUrl] = useState('');
  const [demoScreenshotUrl, setDemoScreenshotUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [voiceUrl, setVoiceUrl] = useState('');

  // Upload states
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingDemoImg, setUploadingDemoImg] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [saving, setSaving] = useState(false);

  // In-app Mic Recorder (max 90s so low-bitrate speech fits free Firestore doc cleanly)
  const MAX_RECORD_SECONDS = 90;
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelRecordingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.onstop = null;
        recorderRef.current.ondataavailable = null;
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setEditingIsActive(true);
    setSection('app_download');
    setTitle('');
    setRewardCoins('0.20');
    setRewardLabel('');
    setStartLink('');
    setRulesText('');
    setRequireProof(true);
    setProofLabel('Username / Screenshot ID');
    setIsTopTask(false);
    setTopTaskOrder('1');
    setDifficulty('Easy');
    setImageUrl('');
    setDemoScreenshotUrl('');
    setVideoUrl('');
    setVoiceUrl('');
  };

  const loadForEdit = (task: RewardTask) => {
    setEditingId(task.id);
    setEditingIsActive(task.isActive);
    setSection(task.appSection || 'app_download');
    setTitle(task.title);
    setRewardCoins(task.rewardCoins.toFixed(2));
    setRewardLabel(task.rewardLabel || '');
    setStartLink(task.downloadUrl || '');
    setRulesText(task.rulesText || task.instructions || '');
    setRequireProof(task.requireProof ?? true);
    setProofLabel(task.proofLabel || 'Username / Screenshot ID');
    setIsTopTask(Boolean(task.isTopTask));
    setTopTaskOrder(String(task.topTaskOrder ?? 1));
    setDifficulty(task.difficulty ?? 'Easy');
    setImageUrl(task.taskImageUrl || (task.demoMediaType === 'image' ? task.demoMediaUrl || '' : ''));
    setDemoScreenshotUrl(task.demoScreenshotUrl || '');
    setVideoUrl(task.taskVideoUrl || (task.demoMediaType === 'video' ? task.demoMediaUrl || '' : ''));
    setVoiceUrl(task.voiceGuideUrl || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveTimer = async (overrideSeconds?: number) => {
    const secs = Math.round(overrideSeconds ?? Number.parseFloat(timerInput));
    if (Number.isNaN(secs) || secs < 1 || secs > 30) {
      onNotify('Timer 1 se 30 second ke beech set karein.', 'error');
      return;
    }
    setSavingTimer(true);
    try {
      await onSaveCarouselSeconds(secs);
      setTimerInput(String(secs));
      onNotify(`Top App Tasks rotation timer ${secs}s save ho gaya!`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Timer save failed.', 'error');
    } finally {
      setSavingTimer(false);
    }
  };

  const handleQuickToggleTop = async (task: RewardTask) => {
    try {
      await onSaveTask({
        ...task,
        isTopTask: !task.isTopTask,
        topTaskOrder: task.topTaskOrder ?? 1,
      });
      onNotify(
        !task.isTopTask
          ? `"${task.title}" Top App Tasks me pin ho gaya!`
          : `"${task.title}" Top App Tasks se hata diya.`,
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    }
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxDim: 760,
        quality: 0.62,
        maxChars: 150_000,
      });
      setImageUrl(compressed);
      onNotify('Task image ready! (Free direct save — Blaze required nahi)', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Image select failed.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDemoScreenshotFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingDemoImg(true);
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxDim: 760,
        quality: 0.62,
        maxChars: 150_000,
      });
      setDemoScreenshotUrl(compressed);
      onNotify('Demo screenshot example ready! Users ko yahi example dikhega.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Demo screenshot failed.', 'error');
    } finally {
      setUploadingDemoImg(false);
    }
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) {
      onNotify('Video 80MB se chhota hona chahiye (ya MP4 URL paste karein).', 'error');
      return;
    }
    setUploadingVideo(true);
    try {
      const url = await uploadTaskMedia(file, 'task_videos');
      setVideoUrl(url);
      onNotify('Task video uploaded!', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? `${err.message} (Free plan par video ke liye MP4 / Drive / YouTube link paste karein.)`
          : 'Free plan par video upload ke liye MP4 URL paste karein.',
        'error',
      );
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleVoiceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVoice(true);
    try {
      if (file.size <= 315 * 1024) {
        const dataUrl = await encodeAudioBlobToDataUrl(file);
        setVoiceUrl(dataUrl);
        onNotify('Voice guide attached! (Free direct save)', 'success');
      } else {
        const url = await uploadTaskMedia(file, 'task_audio');
        setVoiceUrl(url);
        onNotify('Voice guide uploaded!', 'success');
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Audio 300KB se badi hai. Chhoti voice recording karein ya MP3 link paste karein.',
        'error',
      );
    } finally {
      setUploadingVoice(false);
    }
  };

  const startVoiceRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onNotify(
        'Is device par in-app mic supported nahi hai. Audio File upload karein ya Audio URL paste karein.',
        'error',
      );
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      onNotify(
        'MediaRecorder available nahi hai. Audio File upload karein ya Audio URL paste karein.',
        'error',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelRecordingRef.current = false;

      let mimeType = '';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/webm')) {
          mimeType = 'audio/webm';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        }
      }

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          audioBitsPerSecond: 16000,
        });
      } catch {
        recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      }
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);
        setRecordSeconds(0);

        if (cancelRecordingRef.current) {
          cancelRecordingRef.current = false;
          chunksRef.current = [];
          onNotify('Voice recording cancelled.', 'info');
          return;
        }

        const rawType = recorder.mimeType || mimeType || 'audio/webm';
        const cleanType = rawType.split(';')[0] || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: cleanType });
        chunksRef.current = [];

        if (blob.size < 200) {
          onNotify('Recording bahut chhoti thi. Dobara try karein.', 'error');
          return;
        }
        setUploadingVoice(true);
        try {
          const dataUrl = await encodeAudioBlobToDataUrl(blob, 420_000);
          setVoiceUrl(dataUrl);
          onNotify('Voice recording attach ho gayi! Play karke sun sakte hain.', 'success');
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'Voice save failed.', 'error');
        } finally {
          setUploadingVoice(false);
        }
      };

      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      onNotify('Mic recording shuru ho gayi — bolkar Stop dabayein!', 'success');
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          const next = s + 1;
          if (next >= MAX_RECORD_SECONDS && recorderRef.current?.state !== 'inactive') {
            recorderRef.current?.stop();
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      const errName =
        typeof err === 'object' && err && 'name' in err
          ? String((err as { name?: unknown }).name || '')
          : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        onNotify(
          'Mic permission denied! Phone Settings → Apps → MINI X → Permissions → Microphone Allow karein (ya naya APK install karein).',
          'error',
        );
      } else if (errName === 'NotFoundError') {
        onNotify('Microphone nahi mila. Audio File upload karein.', 'error');
      } else {
        onNotify(
          'Mic start nahi hua. Naya APK install karein aur Microphone allow karein, ya Audio File upload karein.',
          'error',
        );
      }
    }
  };

  const stopVoiceRecording = () => {
    cancelRecordingRef.current = false;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const cancelVoiceRecording = () => {
    cancelRecordingRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const formatTimer = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const reward = Number.parseFloat(rewardCoins);
    if (title.trim().length < 2) {
      onNotify('Please enter a valid Task Name.', 'error');
      return;
    }
    if (Number.isNaN(reward) || reward <= 0 || reward > 100) {
      onNotify('Enter valid reward coins between 0.01 and 100.00.', 'error');
      return;
    }
    const normalizedStart = normalizeStartUrl(startLink);
    if (!normalizedStart) {
      onNotify(
        startLink.trim()
          ? 'Start Link valid nahi hai. Sahi link paste karein (e.g. https://play.google.com/...)'
          : 'Start Link required hai — jis app/website ka task hai uska link daalein.',
        'error',
      );
      return;
    }
    const normalizedVideo = videoUrl.trim() ? normalizeStartUrl(videoUrl) : '';
    if (videoUrl.trim() && !normalizedVideo) {
      onNotify('Video URL valid https:// ya http:// link honi chahiye.', 'error');
      return;
    }
    if (!isSafeMediaInput(imageUrl)) {
      onNotify('Image URL valid https:// link ya gallery image honi chahiye.', 'error');
      return;
    }
    if (!isSafeMediaInput(demoScreenshotUrl)) {
      onNotify('Demo Screenshot URL valid https:// link ya gallery image honi chahiye.', 'error');
      return;
    }
    if (!isSafeMediaInput(voiceUrl)) {
      onNotify('Voice Guide URL valid https:// link ya recording honi chahiye.', 'error');
      return;
    }

    const totalMediaSize =
      imageUrl.trim().length + demoScreenshotUrl.trim().length + voiceUrl.trim().length;
    if (totalMediaSize > 780_000) {
      onNotify(
        'Total media size limit cross ho gayi (1 task me max ~750KB). Chhoti voice recording ya image link use karein.',
        'error',
      );
      return;
    }

    const cleanRules = rulesText.trim();
    const sectionMeta = APP_SECTIONS.find((s) => s.id === section) ?? APP_SECTIONS[0];
    setSaving(true);
    try {
      await onSaveTask({
        ...(editingId ? { id: editingId } : {}),
        title: title.trim(),
        subtitle: sectionMeta.label,
        description: sectionMeta.desc,
        instructions: '',
        rulesText: cleanRules || sectionMeta.desc,
        category: 'app',
        appSection: section,
        appSubType: sectionMeta.subType,
        appName: title.trim(),
        rewardLabel: rewardLabel.trim(),
        downloadUrl: normalizedStart,
        taskImageUrl: imageUrl.trim(),
        demoScreenshotUrl: demoScreenshotUrl.trim(),
        taskVideoUrl: normalizedVideo,
        voiceGuideUrl: voiceUrl.trim(),
        demoMediaUrl: imageUrl.trim() || normalizedVideo,
        demoMediaType: imageUrl.trim() ? 'image' : normalizedVideo ? 'video' : 'none',
        requireMobile: false,
        requireProof,
        proofLabel: proofLabel.trim() || 'Username / Screenshot ID',
        rewardCoins: Math.round((reward + Number.EPSILON) * 100) / 100,
        estimatedMinutes: 3,
        steps: [],
        dailyCap: 1,
        isTopTask,
        topTaskOrder: Math.max(1, Math.min(99, Math.round(Number.parseInt(topTaskOrder, 10) || 1))),
        difficulty,
        isActive: editingId ? editingIsActive : true,
      });
      onNotify(editingId ? 'App Task updated live!' : 'App Task published live!', 'success');
      resetForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish App Task.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sectionLabelFor = (id?: AppTaskSection) =>
    APP_SECTIONS.find((s) => s.id === id)?.label || 'APP DOWNLOAD TASK';

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top App Tasks Carousel Rotation Timer Card */}
      <div className="rounded-3xl p-5 bg-gradient-to-r from-[#211044] to-[#120829] border border-[#F5B727]/40 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#FFE066]">
              <Clock className="h-4 w-4" />
              <span>Top App Tasks Carousel Timer</span>
            </div>
            <p className="text-xs text-[#C3B8DE] mt-0.5">
              Upar ghumne wale Top App Tasks kitne second me slide honge (default 2s).
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#3A280A] border border-[#F5B727]/50 font-mono text-xs font-bold text-[#FFE066] shrink-0">
            {carouselSeconds || 2}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[2, 3, 4, 5, 8, 10].map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={savingTimer}
              onClick={() => void handleSaveTimer(sec)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold font-mono border cursor-pointer transition-colors ${
                (carouselSeconds || 2) === sec
                  ? 'bg-[#F5B727] border-[#F5B727] text-[#1A0D02]'
                  : 'bg-[#090514] border-purple-400/30 text-[#E9D5FF] hover:border-[#F5B727]/60'
              }`}
            >
              {sec}s
            </button>
          ))}
          <div className="flex items-center gap-2 ml-auto">
            <input
              type="number"
              min="1"
              max="30"
              value={timerInput}
              onChange={(e) => setTimerInput(e.target.value)}
              className="w-16 min-h-[36px] px-2.5 rounded-xl bg-[#090514] border border-white/15 font-mono text-xs font-bold text-white text-center"
              aria-label="Custom timer seconds"
            />
            <button
              type="button"
              disabled={savingTimer}
              onClick={() => void handleSaveTimer()}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#6D28D9] text-white text-xs font-bold cursor-pointer hover:brightness-110 disabled:opacity-55"
            >
              {savingTimer ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Add / Edit App Task Card */}
      <form
        onSubmit={handlePublish}
        noValidate
        className="rounded-3xl p-5 sm:p-6 bg-gradient-to-b from-[#160D2D] to-[#0D071D] border border-purple-400/25 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-lg sm:text-xl font-bold text-white">
              <Tag className="h-5 w-5 text-[#F5B727]" />
              <span>{editingId ? 'Edit App Task' : 'Add App Task'}</span>
            </div>
            <p className="text-xs text-[#C3B8DE] mt-1">
              Task Name, Reward Coins, Gallery Image, Rules, Start Link &amp; Video/Voice Guide add karein.
            </p>
          </div>
          {editingId && (
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              Cancel Edit
            </Button>
          )}
        </div>

        {/* Section Selector */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-white">
            App Task Section (Kis Row Me Dikhana Hai)
          </div>
          <div className="space-y-2.5">
            {APP_SECTIONS.map((s) => {
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={`w-full rounded-2xl p-3.5 text-left border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2A1F0A]/70 border-[#F5B727] shadow-[0_0_18px_-8px_rgba(245,183,39,0.7)]'
                      : 'bg-[#090514] border-white/12 hover:border-purple-400/40'
                  }`}
                >
                  <div className={`text-sm font-bold ${active ? 'text-[#FFE066]' : 'text-white'}`}>
                    {s.label}
                  </div>
                  <div className="text-xs text-[#8E82AA] mt-0.5 truncate">{s.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Task Name */}
        <div>
          <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">Task Name</label>
          <textarea
            rows={1}
            value={title}
            onChange={(e) => setTitle(e.target.value.replace(/[\r\n]+/g, ' '))}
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
            enterKeyHint="next"
            placeholder="e.g. Install & Register Bonus"
            maxLength={120}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#090514] border border-white/12 text-sm leading-[22px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
            required
          />
        </div>

        {/* Reward Coins + Optional Label */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">
              Reward Coins (Auto Credit on Approve)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={rewardCoins}
              onChange={(e) => setRewardCoins(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#090514] border border-white/12 font-mono text-sm font-bold text-[#FFE066] focus:border-[#F5B727]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">
              Reward Display Label (Optional)
            </label>
            <textarea
              rows={1}
              value={rewardLabel}
              onChange={(e) => setRewardLabel(e.target.value.replace(/[\r\n]+/g, ' '))}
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
              enterKeyHint="next"
              placeholder="e.g. +0.50 Coins or Special Offer"
              maxLength={60}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#090514] border border-white/12 text-sm leading-[22px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
            />
          </div>
        </div>

        {/* Start Link */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#C3B8DE]">
              Start Link (App Download / Target URL) *
            </label>
            <button
              type="button"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  const clean = normalizeStartUrl(text);
                  if (clean) {
                    setStartLink(clean);
                    onNotify('Start Link paste ho gaya!', 'success');
                  } else if (text.trim()) {
                    setStartLink(text.trim());
                    onNotify('Text paste ho gaya — check karein sahi URL hai.', 'info');
                  } else {
                    onNotify('Clipboard khali hai.', 'info');
                  }
                } catch {
                  onNotify('Box par long-press karke Paste karein.', 'info');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24134A] border border-purple-400/35 text-[11px] font-bold text-[#FFE066] cursor-pointer hover:border-[#F5B727]/65"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Paste</span>
            </button>
          </div>
          <div className="relative">
            <textarea
              rows={1}
              value={startLink}
              onChange={(e) => setStartLink(e.target.value.replace(/[\r\n]+/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onBlur={() => {
                const cleaned = normalizeStartUrl(startLink);
                if (cleaned && cleaned !== startLink.trim()) {
                  setStartLink(cleaned);
                }
              }}
              autoComplete="on"
              autoCorrect="on"
              spellCheck={true}
              enterKeyHint="done"
              placeholder="https://play.google.com/store/apps/..."
              className="w-full min-h-[48px] px-4 pr-10 py-3 rounded-xl bg-[#090514] border border-white/12 text-sm leading-[22px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
            />
            {startLink && (
              <button
                type="button"
                onClick={() => setStartLink('')}
                aria-label="Clear start link"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {startLink.trim() ? (
            normalizeStartUrl(startLink) ? (
              <div className="flex items-center gap-1.5 text-[11px] text-[#34D399] font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Link ready: {normalizeStartUrl(startLink)}</span>
              </div>
            ) : (
              <div className="text-[11px] text-[#FCA5A5]">
                Valid URL paste karein (e.g. https://play.google.com/...)
              </div>
            )
          ) : (
            <div className="text-[11px] text-[#8E82AA]">
              Required — user jab &quot;Start Task&quot; dabayega tab yahi link khulega.
            </div>
          )}
        </div>

        {/* Rules & Full Details */}
        <div>
          <label className="block text-xs font-semibold text-[#C3B8DE] mb-1.5">
            Task Rules &amp; Full Details
          </label>
          <textarea
            rows={4}
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
            autoComplete="on"
            autoCorrect="on"
            spellCheck={true}
            autoCapitalize="sentences"
            placeholder={'Step 1: Click Start Task below\nStep 2: Complete sign up & submit proof'}
            className="w-full p-4 rounded-xl bg-[#090514] border border-white/12 text-sm text-white placeholder:text-[#6B6280] focus:border-[#F5B727]"
          />
        </div>

        {/* Task Image (Select from Gallery) */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#C3B8DE]">
            Task Image (Select from Gallery)
          </div>
          {imageUrl ? (
            <div className="relative rounded-2xl overflow-hidden border border-purple-400/30 bg-[#090514]">
              <img
                src={imageUrl}
                alt="Task preview"
                className="w-full max-h-56 object-cover"
              />
              <button
                type="button"
                onClick={() => setImageUrl('')}
                className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Remove image"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="w-full min-h-[54px] rounded-2xl bg-[#0D071D] border border-dashed border-purple-400/45 flex items-center justify-center gap-2 text-sm font-semibold text-[#E9D5FF] cursor-pointer hover:border-[#F5B727]/65 transition-colors">
              <ImagePlus className="h-4 w-4" />
              <span>{uploadingImage ? 'Uploading Image…' : 'Select Image from Gallery'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFile}
                className="hidden"
                disabled={uploadingImage}
              />
            </label>
          )}
          <textarea
            rows={1}
            value={imageUrl.startsWith('data:') ? '' : imageUrl}
            onChange={(e) => setImageUrl(e.target.value.replace(/[\r\n]+/g, ''))}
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
            placeholder="Or paste direct image URL (https://...)"
            className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#090514] border border-white/12 text-xs sm:text-sm leading-[20px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
          />
        </div>

        {/* Demo Screenshot Example (shown inside Task Detail so user knows which screenshot to upload) */}
        <div className="space-y-2 rounded-2xl p-4 bg-[#120A28] border border-[#F5B727]/30">
          <div>
            <div className="text-xs font-bold text-[#FFE066]">
              Demo Screenshot Example (Optional)
            </div>
            <p className="text-[11px] text-[#C3B8DE] mt-0.5">
              Task open karne par user ko ye example image dikhegi — taaki use pata rahe last page ka kaun sa screenshot upload karna hai.
            </p>
          </div>
          {demoScreenshotUrl ? (
            <div className="relative rounded-2xl overflow-hidden border border-[#F5B727]/40 bg-[#090514]">
              <img
                src={demoScreenshotUrl}
                alt="Demo screenshot example"
                className="w-full max-h-56 object-contain bg-[#090514]"
              />
              <button
                type="button"
                onClick={() => setDemoScreenshotUrl('')}
                className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Remove demo screenshot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="w-full min-h-[50px] rounded-2xl bg-[#1A1307] border border-dashed border-[#F5B727]/65 flex items-center justify-center gap-2 text-sm font-semibold text-[#FFE066] cursor-pointer hover:bg-[#2A1F0A] transition-colors">
              <ImagePlus className="h-4 w-4" />
              <span>
                {uploadingDemoImg
                  ? 'Processing Screenshot…'
                  : 'Select Demo Screenshot from Gallery'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleDemoScreenshotFile}
                className="hidden"
                disabled={uploadingDemoImg}
              />
            </label>
          )}
          <textarea
            rows={1}
            value={demoScreenshotUrl.startsWith('data:') ? '' : demoScreenshotUrl}
            onChange={(e) => setDemoScreenshotUrl(e.target.value.replace(/[\r\n]+/g, ''))}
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
            placeholder="Or paste demo screenshot URL (https://...)"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#090514] border border-white/12 text-xs leading-[20px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
          />
        </div>

        {/* Task Video (Gallery, Record Live, or MP4 URL) */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#C3B8DE]">
            Task Video (Upload from Gallery or Record Live)
          </div>
          <label className="w-full min-h-[50px] rounded-2xl bg-[#1A1307] border border-dashed border-[#F5B727]/75 flex items-center justify-center gap-2 text-sm font-bold text-[#FFE066] cursor-pointer hover:bg-[#2A1F0A] transition-colors">
            <Upload className="h-4 w-4" />
            <span>{uploadingVideo ? 'Uploading Video…' : 'Upload Video (Gallery)'}</span>
            <input
              type="file"
              accept="video/*"
              onChange={handleVideoFile}
              className="hidden"
              disabled={uploadingVideo}
            />
          </label>
          <label className="w-full min-h-[50px] rounded-2xl bg-[#1F0B16] border border-dashed border-[#F472B6]/65 flex items-center justify-center gap-2 text-sm font-bold text-[#FDA4AF] cursor-pointer hover:bg-[#2E1020] transition-colors">
            <Video className="h-4 w-4" />
            <span>Record Video Now</span>
            <input
              type="file"
              accept="video/*"
              capture="environment"
              onChange={handleVideoFile}
              className="hidden"
              disabled={uploadingVideo}
            />
          </label>
          <textarea
            rows={1}
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value.replace(/[\r\n]+/g, ''))}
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
            placeholder="Or paste external MP4 video URL (optional)"
            className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#090514] border border-white/12 text-xs sm:text-sm leading-[20px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
          />
          {videoUrl && (
            <div className="relative rounded-2xl overflow-hidden border border-purple-400/30 bg-black">
              <video src={videoUrl} controls className="w-full max-h-56 bg-black" />
              <button
                type="button"
                onClick={() => setVideoUrl('')}
                className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Remove video"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Voice Recording Guide */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#C3B8DE]">
            Voice Recording Guide (Optional · Users can listen before starting task)
          </div>
          <button
            type="button"
            onClick={() => void startVoiceRecording()}
            disabled={uploadingVoice || isRecording}
            className="w-full min-h-[50px] rounded-2xl bg-[#08221E] border border-dashed border-[#34D399]/70 flex items-center justify-center gap-2 text-sm font-bold text-[#6EE7B7] cursor-pointer hover:bg-[#0D322C] transition-colors disabled:opacity-55"
          >
            <Mic className="h-4 w-4" />
            <span>
              {uploadingVoice
                ? 'Saving Voice…'
                : 'Record Voice Now (In-App Mic)'}
            </span>
          </button>
          <label className="w-full min-h-[50px] rounded-2xl bg-[#081F26] border border-dashed border-[#38BDF8]/65 flex items-center justify-center gap-2 text-sm font-bold text-[#7DD3FC] cursor-pointer hover:bg-[#0D2C36] transition-colors">
            <Upload className="h-4 w-4" />
            <span>Upload Audio File</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleVoiceFile}
              className="hidden"
              disabled={uploadingVoice || isRecording}
            />
          </label>
          {isRecording && (
            <div className="rounded-2xl p-4 bg-[#071D1A] border border-[#34D399]/55 space-y-3 animate-fade-up">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mic className="h-4 w-4 text-[#FB7185] shrink-0" />
                  <span className="text-sm font-bold text-[#6EE7B7] leading-snug">
                    Recording Voice ({recordSeconds}s / {MAX_RECORD_SECONDS}s) — Bolte rahiye...
                  </span>
                </div>
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  className="min-h-[34px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer shrink-0"
                >
                  Cancel
                </button>
              </div>
              <button
                type="button"
                onClick={stopVoiceRecording}
                className="w-full min-h-[48px] rounded-2xl bg-[#F43F5E] hover:brightness-110 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Stop &amp; Attach Voice</span>
              </button>
            </div>
          )}
          <textarea
            rows={1}
            value={voiceUrl.startsWith('data:') ? '' : voiceUrl}
            onChange={(e) => setVoiceUrl(e.target.value.replace(/[\r\n]+/g, ''))}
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
            placeholder="Or paste direct MP3/M4A audio URL (optional)"
            className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#090514] border border-white/12 text-xs sm:text-sm leading-[20px] text-white placeholder:text-[#6B6280] focus:border-[#F5B727] resize-none overflow-x-auto whitespace-nowrap"
          />
          {voiceUrl && (
            <div className="rounded-2xl p-3 bg-[#090514] border border-[#34D399]/35 flex items-center gap-3">
              <Volume2 className="h-4 w-4 text-[#34D399] shrink-0" />
              <audio src={voiceUrl} controls className="w-full h-9" />
              <button
                type="button"
                onClick={() => setVoiceUrl('')}
                className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Remove voice guide"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Top Carousel Pin + Difficulty */}
        <div className="rounded-2xl p-4 bg-[#180E33] border border-[#F5B727]/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-sm font-bold text-[#FFE066] cursor-pointer">
              <input
                type="checkbox"
                checked={isTopTask}
                onChange={(e) => setIsTopTask(e.target.checked)}
                className="h-4 w-4 accent-[#F5B727]"
              />
              <Star className="h-4 w-4 fill-current" />
              <span>Show in Top App Tasks (Upar Carousel Me Dikhayein)</span>
            </label>
            {isTopTask && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#C3B8DE]">Order</span>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={topTaskOrder}
                  onChange={(e) => setTopTaskOrder(e.target.value)}
                  className="w-16 min-h-[34px] px-2 rounded-lg bg-[#090514] border border-[#F5B727]/45 font-mono text-xs font-bold text-[#FFE066] text-center"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#C3B8DE] mr-1">Badge:</span>
            {(['Easy', 'Medium', 'Hard'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficulty(level)}
                className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                  difficulty === level
                    ? 'bg-[#351A6E] border-[#F5B727] text-[#FFE066]'
                    : 'bg-[#090514] border-white/15 text-[#C3B8DE]'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Proof Setting */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#E9D5FF] cursor-pointer">
            <input
              type="checkbox"
              checked={requireProof}
              onChange={(e) => setRequireProof(e.target.checked)}
              className="h-4 w-4 accent-[#F5B727]"
            />
            <span>Require Proof / Username Input</span>
          </label>
          {requireProof && (
            <textarea
              rows={1}
              value={proofLabel}
              onChange={(e) => setProofLabel(e.target.value.replace(/[\r\n]+/g, ' '))}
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
              placeholder="Proof label"
              className="flex-1 min-w-[180px] min-h-[38px] px-3 py-2 rounded-xl bg-[#090514] border border-white/12 text-xs leading-[20px] text-white resize-none overflow-hidden whitespace-nowrap"
            />
          )}
        </div>

        {/* Publish Button (Purple -> Gold Gradient) */}
        <button
          type="submit"
          disabled={
            saving ||
            uploadingImage ||
            uploadingDemoImg ||
            uploadingVideo ||
            uploadingVoice ||
            isRecording
          }
          className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-[#7C2AE8] via-[#A855F7] to-[#F5B727] text-white font-bold text-base inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-10px_rgba(168,85,247,0.7)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-55"
        >
          <Plus className="h-5 w-5" />
          <span>{saving ? 'Publishing…' : editingId ? 'Save App Task Changes' : 'Publish App Task'}</span>
        </button>
      </form>

      {/* Published App Tasks List */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Published App Tasks ({tasks.length})</h2>
        {tasks.length === 0 ? (
          <div className="rounded-2xl p-6 purple-card-surface text-center text-sm text-[#C3B8DE]">
            Abhi koi App Task publish nahi hua hai. Upar form bhar kar apna pehla App Task add karein!
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => {
              const thumb =
                task.taskImageUrl || (task.demoMediaType === 'image' ? task.demoMediaUrl : '');
              const hasVideo = Boolean(
                task.taskVideoUrl || (task.demoMediaType === 'video' && task.demoMediaUrl),
              );
              const hasVoice = Boolean(task.voiceGuideUrl);
              return (
                <div
                  key={task.id}
                  className="rounded-2xl p-4 purple-card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={task.title}
                        className="h-14 w-14 rounded-xl object-cover border border-purple-400/25 shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-xl bg-[#0D071D] border border-purple-400/25 flex items-center justify-center text-[#FFE066] shrink-0">
                        <Tag className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#FFE066] uppercase tracking-wider truncate">
                        <span>{sectionLabelFor(task.appSection)}</span>
                        {task.isTopTask && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F5B727] text-[#1A0D02] text-[9px] font-extrabold">
                            TOP #{task.topTaskOrder ?? 1}
                          </span>
                        )}
                      </div>
                      <div className="text-sm sm:text-base font-bold text-white truncate">
                        {task.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#C3B8DE] mt-0.5">
                        <span className="font-mono text-[#FFE066]">
                          +{formatCoins(task.rewardCoins)}
                        </span>
                        {task.rewardLabel && <span>· {task.rewardLabel}</span>}
                        {hasVideo && (
                          <span className="inline-flex items-center gap-1 text-[#FDA4AF]">
                            <Video className="h-3 w-3" /> Video
                          </span>
                        )}
                        {hasVoice && (
                          <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
                            <Volume2 className="h-3 w-3" /> Voice
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 ${
                            normalizeStartUrl(task.downloadUrl) ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                          }`}
                        >
                          <Link2 className="h-3 w-3" />
                          {normalizeStartUrl(task.downloadUrl) ? 'Link OK' : 'No Link'}
                        </span>
                        <span className={task.isActive ? 'text-[#34D399]' : 'text-[#8E82AA]'}>
                          · {task.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleQuickToggleTop(task)}
                      title={task.isTopTask ? 'Remove from Top Carousel' : 'Pin to Top Carousel'}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer border ${
                        task.isTopTask
                          ? 'bg-[#3A280A] border-[#F5B727] text-[#FFE066]'
                          : 'bg-[#170C30] border-purple-400/25 text-[#C3B8DE]'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${task.isTopTask ? 'fill-current' : ''}`} />
                      <span>{task.isTopTask ? 'Top' : 'Pin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loadForEdit(task)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#2B145B] border border-purple-300/35 text-xs font-semibold text-[#FFE066] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task.id, !task.isActive)}
                      className="min-h-[34px] px-3 rounded-lg bg-white/10 text-xs font-semibold text-white cursor-pointer"
                    >
                      {task.isActive ? 'Pause' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteTask(task.id)}
                      className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#FCA5A5] hover:bg-[#3A161F] cursor-pointer"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
