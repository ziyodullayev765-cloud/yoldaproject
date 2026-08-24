/**
 * Admin panel authentication helpers.
 *
 * A single shared password (ADMIN_PASSWORD) gates the panel. On success the
 * login route hands back a signed, HttpOnly cookie — an expiry timestamp plus
 * an HMAC-SHA256 signature over it, keyed by ADMIN_SESSION_SECRET. No session
 * store is needed: verifying just means re-computing the signature.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE_NAME = 'yolda_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 soat

const SECRET = process.env.ADMIN_SESSION_SECRET || '';

const sign = (value) => createHmac('sha256', SECRET).update(value).digest('base64url');

/** Both env vars must be set for the panel to work at all. */
export const isAuthConfigured = () => Boolean(SECRET && process.env.ADMIN_PASSWORD);

export const createSessionToken = () => {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = String(expires);
  return `${payload}.${sign(payload)}`;
};

export const verifySessionToken = (token) => {
  if (!token || !SECRET) return false;
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expected = sign(payload);

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  return Number(payload) > Date.now();
};

/** Constant-time-ish compare; good enough for a single shared admin password. */
export const checkPassword = (input) => {
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected) return false;
  const a = Buffer.from(String(input || ''));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

export const parseCookies = (header) => {
  const out = {};
  String(header || '').split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  });
  return out;
};

export const sessionCookieHeader = (token) => {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
};

export const clearCookieHeader = () =>
  `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export const isRequestAuthed = (req) => {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[COOKIE_NAME]);
};
