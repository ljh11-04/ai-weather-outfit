import { listOutfits } from '../lib/store.js';

export default async function handler(req, res) {
  const limit = Number(req.query?.limit || 10);
  try {
    const rows = await listOutfits(Number.isFinite(limit) ? limit : 10);
    res.status(200).json({ ok: true, rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message, rows: [] });
  }
}
