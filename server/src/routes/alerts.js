import { Router } from 'express';
import { many, query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { mapListing, cardColumns } from '../services/listings.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const alerts = await many(
      `SELECT id, listing_uid, kind, title, message, is_read, created_at
       FROM trufynd.alerts WHERE user_id = $1 ORDER BY created_at DESC LIMIT 60`,
      [req.user.id],
    );
    const uids = [...new Set(alerts.map((a) => a.listing_uid).filter(Boolean))];
    let listingsByUid = new Map();
    if (uids.length) {
      const rows = await many(
        `SELECT ${cardColumns('l')}, ls.score, ls.band, ls.factors, ls.computed_at, false AS saved
         FROM trufynd.listings l
         LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
         WHERE l.uid = ANY($1)`,
        [uids],
      );
      listingsByUid = new Map(rows.map((r) => [r.uid, mapListing(r)]));
    }
    const items = alerts.map((a) => {
      const listing = a.listing_uid ? listingsByUid.get(a.listing_uid) : null;
      return {
        ...a,
        listing: listing
          ? { uid: listing.uid, title: listing.title, cover: listing.cover, score: listing.score, band: listing.band }
          : null,
      };
    });
    const unread = items.filter((i) => !i.is_read).length;
    return res.json({ items, unread });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    await query(`UPDATE trufynd.alerts SET is_read = true WHERE id = $1 AND user_id = $2`, [
      Number(req.params.id),
      req.user.id,
    ]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/read-all', requireAuth, async (req, res, next) => {
  try {
    await query(`UPDATE trufynd.alerts SET is_read = true WHERE user_id = $1`, [req.user.id]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    await query(`DELETE FROM trufynd.alerts WHERE id = $1 AND user_id = $2`, [
      Number(req.params.id),
      req.user.id,
    ]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
