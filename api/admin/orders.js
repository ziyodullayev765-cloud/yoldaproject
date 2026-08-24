/**
 * GET /api/admin/orders — recent orders for the admin panel.
 * Requires a valid session cookie from /api/admin/login.
 */

import { isAuthConfigured, isRequestAuthed } from '../_auth.js';
import { isStoreConfigured, listOrders } from '../_store.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!isAuthConfigured()) {
    return res.status(500).json({ error: 'Admin panel sozlanmagan (ADMIN_PASSWORD / ADMIN_SESSION_SECRET yo‘q)' });
  }
  if (!isRequestAuthed(req)) {
    return res.status(401).json({ error: 'Kirish talab qilinadi' });
  }

  if (!isStoreConfigured()) {
    return res.status(200).json({ ok: true, storeConfigured: false, orders: [] });
  }

  try {
    const orders = await listOrders(50);
    return res.status(200).json({ ok: true, storeConfigured: true, orders });
  } catch (err) {
    console.error('Admin orders fetch failed:', err.message);
    return res.status(502).json({ error: 'Buyurtmalarni olib bo‘lmadi' });
  }
}
