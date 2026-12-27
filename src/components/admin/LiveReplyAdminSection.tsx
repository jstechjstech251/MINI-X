import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Send,
  Upload,
  Video,
  XCircle,
} from 'lucide-react';
import { formatCoins, formatRelativeDate, formatTimeShort } from '../../services/currency';
import { uploadTaskMedia } from '../../services/firestoreService';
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadTaskMedia(file, `${category}_demo`);
      setMediaUrl(url);
      setMediaType(file.type.startsWith('video/') ? 'video' : 'image');
      onNotify(`Shared ${label} video/image uploaded! Click Save Settings to publish.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', 'error');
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
    setSaving(true);
    try {
      await onSaveConfigAndSchedule(
        {
          title: title.trim() || label,
          rewardCoins: Math.round((parsedReward + Number.EPSILON) * 100) / 100,
          requireMobile,
          demoMediaUrl: mediaUrl.trim(),
          demoMediaType: mediaUrl.trim() ? mediaType : 'none',
          rulesText: rulesText.trim(),
        },
        sched,
      );
      onNotify(`${label} settings & timer saved live for all users.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  };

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
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#867D9B] mb-1">Reward per Task (Coins)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={rewardStr}
              onChange={(e) => setRewardStr(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F0D27D]"
            />
          </div>
        </div>

        {/* Single Shared Video / Image */}
        <div className="space-y-2">
          <label className="block text-[11px] text-[#867D9B]">
            Shared Demo Video or Image (1 upload shows to ALL users)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={mediaUrl}
              onChange={(e) => {
                const v = e.target.value;
                setMediaUrl(v);
                if (v && mediaType === 'none') {
                  setMediaType(/\.(mp4|webm|mov)(\?|$)/i.test(v) ? 'video' : 'image');
                }
              }}
              placeholder="Paste video/image URL or click Upload"
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-xs text-[#F6F4FA]"
            />
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as 'none' | 'video' | 'image')}
              className="min-h-[42px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-xs text-[#F6F4FA]"
            >
              <option value="video">Video</option>
              <option value="image">Image</option>
              <option value="none">None</option>
            </select>
            <label className="min-h-[42px] px-3.5 rounded-xl bg-[#23163A] hairline-gold text-xs font-medium text-[#F0D27D] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading…' : 'Upload Video/Img'}</span>
              <input type="file" accept="video/*,image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          {mediaUrl && mediaType !== 'none' && (
            <div className="pt-2 flex items-center gap-2 text-xs text-[#34D399]">
              <Video className="h-4 w-4" />
              <span>Active shared {mediaType} ready for all {label} screens.</span>
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] text-[#867D9B] mb-1">Instructions shown on Screen 1</label>
          <textarea
            rows={2}
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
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
                onChange={(e) => setSched({ ...sched, startHour: Number(e.target.value) })}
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
                onChange={(e) => setSched({ ...sched, endHour: Number(e.target.value) })}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border font-mono text-sm text-[#F6F4FA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#867D9B] mb-1">Mode</label>
              <select
                value={sched.forceStatus}
                onChange={(e) =>
                  setSched({ ...sched, forceStatus: e.target.value as ScheduleWindow['forceStatus'] })
                }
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
                  onChange={(e) => setSched({ ...sched, openAllDaySunday: e.target.checked })}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Sunday 24h Open</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireMobile}
                  onChange={(e) => setRequireMobile(e.target.checked)}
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
                        <input
                          value={codeDraft.note}
                          onChange={(e) =>
                            setCodeDrafts((prev) => ({
                              ...prev,
                              [session.id]: { ...codeDraft, note: e.target.value },
                            }))
                          }
                          placeholder="Copy this code and submit..."
                          className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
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
                          <input
                            value={numDraft.msg}
                            onChange={(e) =>
                              setNumDrafts((prev) => ({
                                ...prev,
                                [session.id]: { ...numDraft, msg: e.target.value },
                              }))
                            }
                            placeholder="Enter instructions shown below number..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D0A14] hairline-border text-sm text-[#F6F4FA]"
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
