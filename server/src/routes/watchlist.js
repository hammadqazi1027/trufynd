import { Router } from 'express';
import { many, one, query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { getListingBase, mapListing, cardColumns } from '../services/listings.js';
import { resolveImages } from '../utils/images.js';

const router = Router();

async function liveListings(uids) {
  if (!uids.length) return new Map();
  const rows = await many(
    `SELECT ${cardColumns('l')}, ls.score, ls.band, ls.factors, ls.computed_at, false AS saved
     FROM trufynd.listings l
     LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
     WHERE l.uid = ANY($1)`,
    [uids],
  );
  return new Map(rows.map((r) => [r.uid, mapListing(r)]));
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const saved = await many(
      `SELECT id, listing_uid, listing_snapshot, price_at_save, created_at
       FROM trufynd.watchlist WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id],
    );
    const live = await liveListings(saved.map((s) => s.listing_uid));
    const items = [];

    for (const row of saved) {
      const listing = live.get(row.listing_uid);
      const savedPrice = row.price_at_save === null ? null : Number(row.price_at_save);
      let priceChange = null;

      if (listing) {
        if (savedPrice && listing.price && listing.price !== savedPrice) {
          const diff = listing.price - savedPrice;
          priceChange = {
            from: savedPrice,
            to: listing.price,
            amount: diff,
            percent: Math.round((diff / savedPrice) * 1000) / 10,
          };
          await query(
            `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
             VALUES ($1,$2,'price','Price change on a saved listing',$3)`,
            [
              req.user.id,
              row.listing_uid,
              `The asking price moved ${diff < 0 ? 'down' : 'up'} ${Math.abs(priceChange.percent)}% to PKR ${listing.price.toLocaleString('en-PK')}.`,
            ],
          );
          await query(
            `UPDATE trufynd.watchlist SET price_at_save = $3, listing_snapshot = $4::jsonb
             WHERE user_id = $1 AND listing_uid = $2`,
            [req.user.id, row.listing_uid, listing.price, JSON.stringify(listing)],
          );
        }
        items.push({
          ...listing,
          saved: true,
          savedAt: row.created_at,
          priceAtSave: savedPrice,
          priceChange,
        });
      } else {
        const snapshot = row.listing_snapshot || {};
        const fallback = resolveImages({ uid: row.listing_uid, source: 'zameen', group: 'property' }, { limit: 1 });
        items.push({
          uid: row.listing_uid,
          title: snapshot.title || 'Saved listing',
          price: snapshot.price || savedPrice || 0,
          cover: snapshot.image || fallback.images[0],
          band: snapshot.band || 'caution',
          bandLabel: snapshot.band === 'safe' ? 'Safe' : snapshot.band === 'high' ? 'High risk' : 'Caution',
          score: snapshot.score || 50,
          saved: true,
          savedAt: row.created_at,
          priceAtSave: savedPrice,
          priceChange: null,
          unavailable: true,
        });
      }
    }

    const unread = await one(
      `SELECT count(*)::int AS n FROM trufynd.alerts WHERE user_id = $1 AND is_read = false`,
      [req.user.id],
    );

    return res.json({ items, unreadAlerts: unread.n, count: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post('/:uid', requireAuth, async (req, res, next) => {
  try {
    const row = await getListingBase(req.params.uid);
    if (!row) return res.status(404).json({ error: 'Listing not found.' });

    const listing = mapListing(row);
    const snapshot = {
      title: listing.title,
      price: listing.price,
      image: listing.cover,
      band: listing.band,
      score: listing.score,
    };

    const result = await query(
      `INSERT INTO trufynd.watchlist (user_id, listing_uid, listing_snapshot, price_at_save)
       VALUES ($1,$2,$3::jsonb,$4)
       ON CONFLICT (user_id, listing_uid) DO NOTHING
       RETURNING id, created_at`,
      [req.user.id, req.params.uid, JSON.stringify(snapshot), listing.price],
    );

    if (result.rows.length) {
      await query(
        `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
         VALUES ($1,$2,'watch','Price tracking started',$3)`,
        [req.user.id, req.params.uid, `We are watching "${listing.title.slice(0, 70)}" for price changes and new reports.`],
      );
    }

    return res.status(201).json({ saved: true, listing: { ...listing, saved: true } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:uid', requireAuth, async (req, res, next) => {
  try {
    await query(`DELETE FROM trufynd.watchlist WHERE user_id = $1 AND listing_uid = $2`, [
      req.user.id,
      req.params.uid,
    ]);
    return res.json({ saved: false });
  } catch (err) {
    return next(err);
  }
});

export default router;
