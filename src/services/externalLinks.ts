import { isSafeDataMediaUrl } from './mediaService';

export const toSafeHttpUrl = (raw?: string | null): string => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
};

/**
 * Safely normalizes user-pasted Start Links (e.g. from Android clipboard/Translate):
 * - Extracts the first https:// or http:// URL if surrounded by extra text
 * - Auto-prepends https:// for bare domains like play.google.com/store/apps/...
 * - Strictly rejects unsafe schemes (javascript:, data:, vbscript:, etc.)
 */
export const normalizeStartUrl = (raw?: string | null): string => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  const embedded = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (embedded?.[0]) {
    return toSafeHttpUrl(embedded[0]);
  }

  const direct = toSafeHttpUrl(trimmed);
  if (direct) return direct;

  // Reject explicit non-http schemes like javascript:, data:, file:, etc.
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) return '';

  // Auto-prepend https:// for bare domains (no spaces, contains a dot).
  if (!/\s/.test(trimmed) && trimmed.includes('.')) {
    return toSafeHttpUrl(`https://${trimmed}`);
  }

  return '';
};

export const HELP_VIDEO_DOC_PREFIX = 'firestore-doc:';

export const isHelpVideoDocRef = (raw?: string | null): boolean =>
  (raw || '').trim().startsWith(HELP_VIDEO_DOC_PREFIX);

export const extractHelpVideoDocId = (raw?: string | null): string => {
  const trimmed = (raw || '').trim();
  if (!trimmed.startsWith(HELP_VIDEO_DOC_PREFIX)) return '';
  const id = trimmed.slice(HELP_VIDEO_DOC_PREFIX.length).trim();
  return /^[a-zA-Z0-9_-]{1,80}$/.test(id) ? id : '';
};

export const toSafeMediaUrl = (raw?: string | null): string => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (isSafeDataMediaUrl(trimmed)) return trimmed;
  return toSafeHttpUrl(trimmed);
};

export const isAndroidDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
};

export const isAndroidWebView = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (!/Android/i.test(ua)) return false;
  return /\bwv\b/i.test(ua) || /Version\/\d+\.\d+.*Chrome/i.test(ua);
};

export const isPlayStoreUrl = (raw?: string | null): boolean => {
  const safe = toSafeHttpUrl(raw);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    return (
      (parsed.hostname === 'play.google.com' || parsed.hostname === 'market.android.com') &&
      parsed.pathname.startsWith('/store/apps')
    );
  } catch {
    return false;
  }
};

/**
 * Returns an href that breaks out of in-app WebViews / wrappers on Android
 * so Play Store offers launch the real Google Play Store app and other task
 * links open in the external browser instead of inside the app.
 */
export const buildExternalLaunchHref = (raw?: string | null): string => {
  const safeUrl = toSafeHttpUrl(raw);
  if (!safeUrl) return '';
  if (!isAndroidDevice()) return safeUrl;

  try {
    const parsed = new URL(safeUrl);
    const encodedFallback = encodeURIComponent(safeUrl);

    // Always launch Play Store app details externally via native Play Store package.
    if (
      parsed.hostname === 'play.google.com' &&
      parsed.pathname === '/store/apps/details' &&
      parsed.searchParams.has('id')
    ) {
      return `intent://details${parsed.search}#Intent;scheme=market;package=com.android.vending;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodedFallback};end`;
    }

    // For other links inside an Android WebView wrapper, force launch outside the app.
    if (isAndroidWebView()) {
      const scheme = parsed.protocol.replace(':', '');
      const intentPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
      const pkg =
        parsed.hostname === 'play.google.com' ? ';package=com.android.vending' : '';
      return `intent://${intentPath}#Intent;scheme=${scheme}${pkg};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodedFallback};end`;
    }
  } catch {
    return safeUrl;
  }

  return safeUrl;
};

export interface ParsedVideoSource {
  kind: 'none' | 'youtube' | 'drive' | 'direct' | 'external';
  embedUrl: string;
  externalUrl: string;
}

export const getYouTubeVideoId = (raw?: string | null): string => {
  const safe = normalizeStartUrl(raw);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live' || p === 'v');
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{6,20}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return '';
  }
  return '';
};

export const getGoogleDriveFileId = (raw?: string | null): string => {
  const safe = normalizeStartUrl(raw);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host !== 'drive.google.com') return '';
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (fileMatch?.[1]) return fileMatch[1];
    const qId = parsed.searchParams.get('id');
    if (qId && /^[a-zA-Z0-9_-]{10,}$/.test(qId)) return qId;
  } catch {
    return '';
  }
  return '';
};

export const isLikelyVideoUrl = (raw?: string | null): boolean => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return false;
  if (/^data:video\//i.test(trimmed) || isHelpVideoDocRef(trimmed)) return true;
  const safe = normalizeStartUrl(trimmed);
  if (!safe) return false;
  if (getYouTubeVideoId(safe) || getGoogleDriveFileId(safe)) return true;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (/\.(mp4|webm|mov|m4v|ogg|ogv|m3u8)(\?|$)/i.test(parsed.pathname + parsed.search)) {
      return true;
    }
    if (
      host.includes('vimeo.com') ||
      host.includes('loom.com') ||
      host.includes('streamable.com') ||
      host.includes('dailymotion.com') ||
      host.includes('dai.ly') ||
      host.includes('t.me') ||
      host.includes('instagram.com') ||
      host.includes('firebasestorage.googleapis.com') ||
      host.includes('res.cloudinary.com')
    ) {
      return !/\.(jpg|jpeg|png|webp|gif|svg)(\?|$)/i.test(parsed.pathname);
    }
  } catch {
    return false;
  }
  return false;
};

export const parseVideoSource = (raw?: string | null): ParsedVideoSource => {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { kind: 'none', embedUrl: '', externalUrl: '' };
  }
  if (/^data:video\//i.test(trimmed) && isSafeDataMediaUrl(trimmed)) {
    return { kind: 'direct', embedUrl: trimmed, externalUrl: '' };
  }
  const safe = normalizeStartUrl(trimmed);
  if (!safe) {
    return { kind: 'none', embedUrl: '', externalUrl: '' };
  }
  const ytId = getYouTubeVideoId(safe);
  if (ytId) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&playsinline=1&modestbranding=1`,
      externalUrl: safe,
    };
  }
  const driveId = getGoogleDriveFileId(safe);
  if (driveId) {
    return {
      kind: 'drive',
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      externalUrl: safe,
    };
  }
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (
      /\.(mp4|webm|mov|m4v|ogg|ogv|m3u8)(\?|$)/i.test(parsed.pathname + parsed.search) ||
      host.includes('firebasestorage.googleapis.com') ||
      (host.includes('res.cloudinary.com') && parsed.pathname.includes('/video/'))
    ) {
      return { kind: 'direct', embedUrl: safe, externalUrl: safe };
    }
    if (
      host.includes('t.me') ||
      host.includes('instagram.com') ||
      host.includes('facebook.com') ||
      host.includes('fb.watch') ||
      host.includes('loom.com') ||
      host.includes('vimeo.com') ||
      host.includes('dailymotion.com') ||
      host.includes('dai.ly')
    ) {
      return { kind: 'external', embedUrl: '', externalUrl: safe };
    }
  } catch {
    return { kind: 'none', embedUrl: '', externalUrl: '' };
  }
  // Default unknown HTTPS video URLs to direct HTML5 video with external fallback button
  return { kind: 'direct', embedUrl: safe, externalUrl: safe };
};
