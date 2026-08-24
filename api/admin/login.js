/**
 * POST /api/admin/login
 *
 * Checks the submitted password against ADMIN_PASSWORD and, on success,
 * hands back a signed session cookie (see api/_auth.js).
 */

import { isAuthConfigured, checkPassword, createSessionToken, sessionCookieHeader } from '../_auth.js';

/**
 * Crude in-memory throttle against password guessing — same caveat as
 * /api/order: serverless instances are ephemeral, so this only blunts a
 * burst from one warm instance.
 */
const attempts = new Map();
const isThrottled = (key) => {
  const now = Date.now();
  for (const [k, t] of attempts) if (now - t > 30_000) attempts.delete(k);
  if (attempts.has(key)) return true;
  attempts.set(key, now);
  return false;
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!isAuthConfigured()) {
    return res.status(500).json({ error: 'Admin panel sozlanmagan (ADMIN_PASSWORD / ADMIN_SESSION_SECRET yo‘q)' });
  }

  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  if (isThrottled(String(ip))) {
    return res.status(429).json({ error: 'Biroz kuting va qayta urinib ko‘ring' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
  if (!checkPassword(body.password)) {
    return res.status(401).json({ error: 'Parol noto‘g‘ri' });
  }

  res.setHeader('Set-Cookie', sessionCookieHeader(createSessionToken()));
  return res.status(200).json({ ok: true });
}
