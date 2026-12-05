import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { many, one, query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { REPORT_REASONS } from '../utils/categories.js';
import { computeAndCacheScore, getListingBase, mapListing } from '../services/listings.js';

const router = Router();
const VALID_REASONS = new Set(REPORT_REASONS.map((r) => r.value));

const reportLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'You have submitted many reports recently. Please try again later.' },
});

router.post('/listings/:uid/report', requireAuth, reportLimit, async (req, res, next) => {
  try {
    const uid = req.params.uid;
    const reason = String(req.body?.reason || '');
    const comment = String(req.body?.comment || '').trim().slice(0, 800);
    if (!VALID_REASONS.has(reason)) return res.status(400).json({ error: 'Choose a valid report reason.' });

    const row = await getListingBase(uid);
    if (!row) return res.status(404).json({ error: 'Listing not found.' });

    try {
      await query(
        `INSERT INTO trufynd.reports (user_id, listing_uid, reason, comment)
         VALUES ($1,$2,$3,$4)`,
        [req.user.id, uid, reason, comment || null],
      );
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'You have already reported this listing.' });
      }
      throw err;
    }

    const open = await one(
      `SELECT count(*)::int AS n FROM trufynd.reports WHERE listing_uid = $1 AND status = 'open'`,
      [uid],
    );
    const computed = await computeAndCacheScore(row, open.n);

    // Let everyone else watching this listing know.
    await query(
      `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
       SELECT user_id, $1, 'report', 'A saved listing received a new report',
              'Another buyer flagged this listing. The trust score has been recalculated.'
       FROM trufynd.watchlist WHERE listing_uid = $1 AND user_id <> $2`,
      [uid, req.user.id],
    );
    await query(
      `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
       VALUES ($1,$2,'report','Report received',$3)`,
      [req.user.id, uid, `Thank you. Your report is open and the trust score is now ${computed.score}/100.`],
    );

    const listing = mapListing({ ...row, score: computed.score, band: computed.band, factors: computed.factors });
    return res.status(201).json({
      ok: true,
      score: computed.score,
      band: computed.band,
      openReports: open.n,
      listing: { ...listing, reported: true },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/reports', requireAuth, async (req, res, next) => {
  try {
    const rows = await many(
      `SELECT r.id, r.listing_uid, r.reason, r.comment, r.status, r.created_at,
              l.title, l.price, l.city
       FROM trufynd.reports r
       LEFT JOIN trufynd.listings l ON l.uid = r.listing_uid
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.id],
    );
    return res.json({ items: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
