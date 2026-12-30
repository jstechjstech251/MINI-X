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
