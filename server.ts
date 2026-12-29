import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_EMAIL = 'jsbhaijsbhai8@gmail.com';
const CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

// Load public Firebase project ID from firebase-applet-config.json
function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    return parsed.projectId || '';
  } catch {
    return process.env.FIREBASE_PROJECT_ID || '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const res = await fetch(CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAt: now + Math.max(60_000, maxAgeMs) };
  return certs;
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  email_verified: boolean;
}

async function verifyAdminBearerToken(req: Request): Promise<VerifiedFirebaseToken | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3 || !FIREBASE_PROJECT_ID) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const isValidSig = verifier.verify(cert, base64UrlToBuffer(sigB64));
    if (!isValidSig) return null;

    const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      iat?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (payload.email_verified !== true) return null;
    if (typeof payload.email !== 'string' || payload.email.trim().toLowerCase() !== ADMIN_EMAIL) {
      return null;
    }

    return {
      uid: payload.sub,
      email: payload.email.trim().toLowerCase(),
      email_verified: true,
    };
  } catch {
    return null;
  }
}

function getOneSignalEnv(): { appId: string; restKey: string } {
  const appId = (process.env.VITE_ONESIGNAL_APP_ID || process.env.ONESIGNAL_APP_ID || '').trim();
  const restKey = (process.env.ONESIGNAL_REST_API_KEY || '').trim();
  return { appId, restKey };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/push/status', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Admin authorization required.' });
      return;
    }
    const { appId, restKey } = getOneSignalEnv();
    res.json({
      appIdConfigured: appId.length > 6,
      restKeyConfigured: restKey.length > 10,
      ready: appId.length > 6 && restKey.length > 10,
    });
  });

  app.post('/api/push/send', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(403).json({ error: 'Only the authorized Admin can send push notifications.' });
      return;
    }

    const { appId, restKey } = getOneSignalEnv();
    if (!appId || !restKey) {
      res.status(503).json({
        error: 'Server push not configured. Add VITE_ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY in Secrets.',
      });
      return;
    }

    const body = req.body as {
      title?: unknown;
      message?: unknown;
      imageUrl?: unknown;
      target?: unknown;
      recipientIds?: unknown;
      url?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
    const rawImage = typeof body.imageUrl === 'string' ? body.imageUrl.trim().slice(0, 500) : '';
    const safeImageUrl = /^https:\/\//i.test(rawImage) ? rawImage : '';
    const target = body.target === 'users' ? 'users' : 'all';

    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }

    const safeIds = Array.isArray(body.recipientIds)
      ? Array.from(
          new Set(
            body.recipientIds
              .filter((v): v is string => typeof v === 'string' && SAFE_ID_RE.test(v))
              .slice(0, 500),
          ),
        )
      : [];

    if (target === 'users' && safeIds.length === 0) {
      res.status(400).json({ error: 'No valid recipient IDs provided.' });
      return;
    }

    const oneSignalPayload: Record<string, unknown> = {
      app_id: appId,
      headings: { en: title },
      contents: { en: message },
      target_channel: 'push',
      small_icon: 'ic_stat_minix',
      large_icon: 'ic_launcher',
      android_accent_color: 'FFF5B727',
    };

    if (safeImageUrl) {
      oneSignalPayload.big_picture = safeImageUrl;
      oneSignalPayload.chrome_web_image = safeImageUrl;
    }

    if (target === 'users') {
      oneSignalPayload.include_aliases = { external_id: safeIds };
    } else {
      oneSignalPayload.included_segments = ['Total Subscriptions'];
    }

    if (typeof body.url === 'string' && body.url.startsWith('/') && !body.url.startsWith('//')) {
      oneSignalPayload.web_url = undefined;
      oneSignalPayload.data = { path: body.url.slice(0, 120), imageUrl: safeImageUrl || undefined };
    }

    const authScheme = restKey.startsWith('os_v2_') ? `Key ${restKey}` : `Basic ${restKey}`;

    try {
      const osRes = await fetch('https://api.onesignal.com/notifications', {
        method: 'POST',
        headers: {
          Authorization: authScheme,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(oneSignalPayload),
      });
      const data = (await osRes.json().catch(() => ({}))) as {
        id?: string;
        recipients?: number;
        errors?: unknown;
      };

      if (!osRes.ok) {
        const errDetail = Array.isArray(data.errors)
          ? data.errors.join(', ')
          : 'OneSignal rejected the push request.';
        res.status(502).json({ error: errDetail });
        return;
      }

      res.json({
        ok: true,
        id: data.id || '',
        recipients: typeof data.recipients === 'number' ? data.recipients : 0,
      });
    } catch {
      res.status(502).json({ error: 'Failed to reach OneSignal push service.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MINI X server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
