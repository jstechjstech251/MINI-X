export interface ScheduleWindow {
  enabled: boolean;
  startHour: number; // 0-23, default 17 (5 PM)
  startMinute: number; // 0-59
  endHour: number; // 0-23, default 19 (7 PM)
  endMinute: number; // 0-59
  openAllDaySunday: boolean;
  forceStatus: 'auto' | 'open' | 'closed';
  timezone: string; // e.g. 'Asia/Kolkata'
}

export interface ScheduleStatus {
  isOpen: boolean;
  reason: string;
  windowLabel: string;
  countdownLabel: string;
  isSundayOpen: boolean;
}

export const DEFAULT_WB_TG_SCHEDULE: ScheduleWindow = {
  enabled: true,
  startHour: 17,
  startMinute: 0,
  endHour: 19,
  endMinute: 0,
  openAllDaySunday: true,
  forceStatus: 'auto',
  timezone: 'Asia/Kolkata',
};

function formatClock(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mm = String(minute).padStart(2, '0');
  return `${h12}:${mm} ${period}`;
}

export function getZonedParts(date: Date, timeZone: string): {
  weekday: number; // 0 = Sun ... 6 = Sat
  hour: number;
  minute: number;
  second: number;
  dateKey: string;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const map: Record<string, string> = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }
    const weekdays: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const hourRaw = Number.parseInt(map.hour ?? '0', 10);
    return {
      weekday: weekdays[map.weekday ?? 'Sun'] ?? date.getDay(),
      hour: hourRaw === 24 ? 0 : hourRaw,
      minute: Number.parseInt(map.minute ?? '0', 10),
      second: Number.parseInt(map.second ?? '0', 10),
      dateKey: `${map.year}-${map.month}-${map.day}`,
    };
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return {
      weekday: date.getDay(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
      dateKey: `${y}-${m}-${d}`,
    };
  }
}

export function getTodayIstKey(date = new Date()): string {
  return getZonedParts(date, 'Asia/Kolkata').dateKey;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function evaluateScheduleWindow(
  schedule: ScheduleWindow,
  now = new Date(),
): ScheduleStatus {
  const windowLabel = `${formatClock(schedule.startHour, schedule.startMinute)} – ${formatClock(
    schedule.endHour,
    schedule.endMinute,
  )} IST${schedule.openAllDaySunday ? ' · All Day Sunday' : ''}`;

  if (!schedule.enabled || schedule.forceStatus === 'closed') {
    return {
      isOpen: false,
      reason: 'Currently paused by Admin',
      windowLabel,
      countdownLabel: 'Closed',
      isSundayOpen: false,
    };
  }

  if (schedule.forceStatus === 'open') {
    return {
      isOpen: true,
      reason: 'Manually opened by Admin',
      windowLabel,
      countdownLabel: 'Open Now',
      isSundayOpen: false,
    };
  }

  const zoned = getZonedParts(now, schedule.timezone || 'Asia/Kolkata');
  const nowSecs = zoned.hour * 3600 + zoned.minute * 60 + zoned.second;
  const startSecs = schedule.startHour * 3600 + schedule.startMinute * 60;
  const endSecs = schedule.endHour * 3600 + schedule.endMinute * 60;

  if (schedule.openAllDaySunday && zoned.weekday === 0) {
    const remaining = 86400 - nowSecs;
    return {
      isOpen: true,
      reason: 'Sunday Special — Open all day',
      windowLabel,
      countdownLabel: `${formatDuration(remaining)} left today`,
      isSundayOpen: true,
    };
  }

  if (nowSecs >= startSecs && nowSecs < endSecs) {
    return {
      isOpen: true,
      reason: 'Task window is live',
      windowLabel,
      countdownLabel: `Closes in ${formatDuration(endSecs - nowSecs)}`,
      isSundayOpen: false,
    };
  }

  if (nowSecs < startSecs) {
    return {
      isOpen: false,
      reason: `Opens at ${formatClock(schedule.startHour, schedule.startMinute)} IST`,
      windowLabel,
      countdownLabel: `Opens in ${formatDuration(startSecs - nowSecs)}`,
      isSundayOpen: false,
    };
  }

  // After closing time: check if tomorrow is Sunday and open all day
  const tomorrowIsSunday = zoned.weekday === 6 && schedule.openAllDaySunday;
  const secsUntilMidnight = 86400 - nowSecs;
  const secsUntilOpen = tomorrowIsSunday ? secsUntilMidnight : secsUntilMidnight + startSecs;

  return {
    isOpen: false,
    reason: tomorrowIsSunday
      ? 'Opens at 12:00 AM (All Day Sunday)'
      : `Next window ${formatClock(schedule.startHour, schedule.startMinute)} IST tomorrow`,
    windowLabel,
    countdownLabel: `Opens in ${formatDuration(secsUntilOpen)}`,
    isSundayOpen: false,
  };
}

export interface ScheduleAlertState {
  dateKey: string;
  isOpen: boolean;
  isSundayOpen: boolean;
  isOpeningNow: boolean;
  isEndingSoon: boolean;
  remainingMinutes: number;
}

/**
 * Evaluates whether a WB/TG schedule window should emit an automatic daily
 * "Now Open" or "Ending Soon" notification right now.
 */
export function getScheduleAlertState(
  schedule: ScheduleWindow,
  endingMinutesBefore = 15,
  now = new Date(),
): ScheduleAlertState {
  const tz = schedule.timezone || 'Asia/Kolkata';
  const zoned = getZonedParts(now, tz);
  const nowSecs = zoned.hour * 3600 + zoned.minute * 60 + zoned.second;
  const startSecs = schedule.startHour * 3600 + schedule.startMinute * 60;
  const endSecs = schedule.endHour * 3600 + schedule.endMinute * 60;
  const safeEndingMins = Math.min(120, Math.max(1, Math.floor(endingMinutesBefore)));

  if (!schedule.enabled || schedule.forceStatus !== 'auto') {
    return {
      dateKey: zoned.dateKey,
      isOpen: schedule.enabled && schedule.forceStatus === 'open',
      isSundayOpen: false,
      isOpeningNow: false,
      isEndingSoon: false,
      remainingMinutes: 0,
    };
  }

  if (schedule.openAllDaySunday && zoned.weekday === 0) {
    const remainingSecs = Math.max(0, 86400 - nowSecs);
    return {
      dateKey: zoned.dateKey,
      isOpen: true,
      isSundayOpen: true,
      isOpeningNow: true,
      isEndingSoon: remainingSecs > 0 && remainingSecs <= safeEndingMins * 60,
      remainingMinutes: Math.max(1, Math.ceil(remainingSecs / 60)),
    };
  }

  if (nowSecs >= startSecs && nowSecs < endSecs) {
    const remainingSecs = Math.max(0, endSecs - nowSecs);
    return {
      dateKey: zoned.dateKey,
      isOpen: true,
      isSundayOpen: false,
      isOpeningNow: true,
      isEndingSoon: remainingSecs > 0 && remainingSecs <= safeEndingMins * 60,
      remainingMinutes: Math.max(1, Math.ceil(remainingSecs / 60)),
    };
  }

  return {
    dateKey: zoned.dateKey,
    isOpen: false,
    isSundayOpen: false,
    isOpeningNow: false,
    isEndingSoon: false,
    remainingMinutes: 0,
  };
}

