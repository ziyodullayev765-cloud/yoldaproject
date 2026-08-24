/**
 * Optional order log for the admin panel, backed by Upstash Redis (add the
 * "Redis" integration from the Vercel Marketplace to a project and it wires
 * up UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN automatically). This
 * is entirely separate from the order → Telegram flow: with no Redis
 * attached, every function here is a silent no-op and the site keeps working
 * exactly as before — only the admin panel has nothing to show.
 *
 * Each order is stored under its own key with a TTL, so old orders clean
 * themselves up without any maintenance job. A sorted set indexes codes by
 * creation time so the admin panel can list "most recent first" cheaply.
 */

import { Redis } from '@upstash/redis';

const ORDER_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 kun
const INDEX_KEY = 'yolda:orders:index';
const MAX_INDEX = 1000;

export const isStoreConfigured = () =>
  Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

let redis = null;
const client = () => {
  if (!redis) redis = Redis.fromEnv();
  return redis;
};

const orderKey = (code) => `yolda:order:${code}`;

export const saveOrder = async (order) => {
  if (!isStoreConfigured()) return;
  const r = client();
  await r.set(orderKey(order.code), order, { ex: ORDER_TTL_SECONDS });
  await r.zadd(INDEX_KEY, { score: Date.now(), member: order.code });
  // Keep the index from growing forever if the store outlives its orders.
  await r.zremrangebyrank(INDEX_KEY, 0, -(MAX_INDEX + 1));
};

export const updateOrderStatus = async (code, patch) => {
  if (!isStoreConfigured()) return;
  const r = client();
  const existing = await r.get(orderKey(code));
  if (!existing) return; // expired or never stored — nothing to update
  await r.set(orderKey(code), { ...existing, ...patch }, { ex: ORDER_TTL_SECONDS });
};

export const listOrders = async (limit = 50) => {
  if (!isStoreConfigured()) return [];
  const r = client();
  const codes = await r.zrange(INDEX_KEY, 0, limit - 1, { rev: true });
  if (!codes || !codes.length) return [];
  const keys = codes.map(orderKey);
  const values = await r.mget(...keys);
  return values.filter(Boolean);
};
