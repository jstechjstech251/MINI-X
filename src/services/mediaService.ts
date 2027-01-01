/**
 * Client-side free media helpers for Spark-plan Firestore apps (no Blaze Storage required).
 * Compresses images to compact JPEGs and keeps voice recordings well below Firestore's 1 MB doc limit.
 */

const SAFE_DATA_MEDIA_RE =
  /^data:(image\/(jpeg|jpg|png|webp|gif)|audio\/(webm|mp4|mpeg|mp3|ogg|wav|x-m4a|m4a|aac)|video\/(mp4|webm|quicktime|ogg|3gpp|x-m4v));base64,[A-Za-z0-9+/=]+$/i;

export function isSafeDataMediaUrl(raw?: string | null): boolean {
  const trimmed = (raw || '').trim();
  return trimmed.length > 32 && SAFE_DATA_MEDIA_RE.test(trimmed);
}

export async function compressImageToDataUrl(
  file: File,
  options?: { maxDim?: number; quality?: number; maxChars?: number },
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, or WebP).');
  }
  const maxDim = options?.maxDim ?? 760;
  const initialQuality = options?.quality ?? 0.62;
  const maxChars = options?.maxChars ?? 160_000; // ~120 KB raw JPEG -> safe inside Firestore doc

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load nahi hui. Dusri image select karein.'));
      el.src = objectUrl;
    });

    const render = (dim: number, q: number): string => {
      const w = img.naturalWidth || img.width || 1;
      const h = img.naturalHeight || img.height || 1;
      const scale = Math.min(1, dim / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Image compress nahi ho saki.');
      }
      ctx.fillStyle = '#0D061C';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      return canvas.toDataURL('image/jpeg', q);
    };

    let dataUrl = render(maxDim, initialQuality);
    if (dataUrl.length > maxChars) {
      dataUrl = render(Math.min(580, maxDim), 0.5);
    }
    if (dataUrl.length > maxChars) {
      dataUrl = render(440, 0.42);
    }
    if (dataUrl.length > maxChars) {
      throw new Error('Image bahut badi hai. Chhoti screenshot image select karein.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function encodeAudioBlobToDataUrl(
  blob: Blob,
  maxChars = 420_000, // ~315 KB raw audio -> plenty of headroom inside 1 MB Firestore doc
): Promise<string> {
  if (blob.size < 200) {
    throw new Error('Recording bahut chhoti thi. Dobara record karein.');
  }
  const cleanMime = (blob.type || 'audio/webm').split(';')[0] || 'audio/webm';
  const normalizedBlob = blob.type === cleanMime ? blob : new Blob([blob], { type: cleanMime });

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Audio read nahi hua.'));
      }
    };
    reader.onerror = () => reject(new Error('Audio read failed.'));
    reader.readAsDataURL(normalizedBlob);
  });

  if (dataUrl.length > maxChars) {
    throw new Error(
      'Audio file badi hai (free limit ~300KB). Chhoti voice recording karein ya MP3/M4A link paste karein.',
    );
  }
  return dataUrl;
}

export async function encodeVideoFileToDataUrl(
  file: File,
  maxBytes = 550_000, // ~735 KB base64 -> safely under Firestore's 1 MB document limit
): Promise<string> {
  if (!file.type.startsWith('video/')) {
    throw new Error('Please select a valid video file (MP4 or WebM).');
  }
  if (file.size > maxBytes) {
    const mb = (file.size / (1024 * 1024)).toFixed(2);
    throw new Error(
      `Video size ${mb} MB hai (free limit 550 KB). Video compress karke upload karein, ya YouTube/Google Drive link paste karein.`,
    );
  }
  const rawMime = (file.type || 'video/mp4').split(';')[0].toLowerCase();
  const safeMime = /^video\/(mp4|webm|quicktime|ogg|3gpp|x-m4v)$/.test(rawMime)
    ? rawMime
    : 'video/mp4';
  const normalizedBlob = file.type === safeMime ? file : new Blob([file], { type: safeMime });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Video read nahi hua.'));
      }
    };
    reader.onerror = () => reject(new Error('Video read failed.'));
    reader.readAsDataURL(normalizedBlob);
  });
  return dataUrl;
}

export function formatElapsedSince(isoDate: string, nowMs: number): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return `${mins}m ${secs}s ago`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return `${hrs}h ${remMins}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h ago`;
}
