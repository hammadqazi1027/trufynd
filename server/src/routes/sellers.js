import { Router } from 'express';
import { createHash, randomInt } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import { many, one, query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { maskPhone } from '../services/listings.js';

const router = Router();

const codeLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many code requests. Please wait a few minutes.' },
});

function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('92')) local = `0${local.slice(2)}`;
  if (local.length === 10 && local.startsWith('3')) local = `0${local}`;
  if (!/^03\d{9}$/.test(local)) return null;
  return { local, e164: `+92${local.slice(1)}` };
}

function hashCode(phone, code) {
  return createHash('sha256').update(`${phone}:${code}:${config.jwtSecret}`).digest('hex');
}

router.get('/sellers/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid seller id.' });
    const seller = await one(
      `SELECT s.id, s.source, s.name, s.agency_name, s.seller_type, s.rating, s.review_count,
              s.is_verified, s.city, s.member_since, s.active_ad_count, s.listings_seen, s.logo_url,
              st.score AS trust_score, st.confidence AS trust_confidence,
              st.components AS trust_components, st.computed_at
       FROM sellers s LEFT JOIN seller_trust_latest st ON st.seller_id = s.id
       WHERE s.id = $1`,
      [id],
    );
    if (!seller) return res.status(404).json({ error: 'Seller not found.' });
    const reviews = await many(
      `SELECT rating, title, body, reviewer_name, reviewed_at
       FROM seller_reviews WHERE seller_id = $1 ORDER BY reviewed_at DESC NULLS LAST LIMIT 6`,
      [id],
    );
    return res.json({ seller, reviews });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify/start', requireAuth, codeLimit, async (req, res, next) => {
  try {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) {
      return res.status(400).json({ error: 'Enter a valid Pakistani mobile number, for example 0300 1234567.' });
    }

    const code = String(randomInt(100000, 999999));
    const codeHash = hashCode(phone.e164, code);
    await query(
      `INSERT INTO trufynd.verifications (user_id, phone, code_hash, expires_at)
       VALUES ($1,$2,$3, now() + interval '5 minutes')`,
      [req.user.id, phone.e164, codeHash],
    );

    return res.json({
      sent: true,
      phone: phone.e164,
      masked: maskPhone(phone.e164),
      expiresInSeconds: 300,
      // In production the SMS gateway delivers this. In the FYP demo the code
      // is returned so the flow can be completed without an SMS provider.
      devCode: config.isProd ? undefined : code,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify/confirm', requireAuth, async (req, res, next) => {
  try {
    const phone = normalizePhone(req.body?.phone);
    const code = String(req.body?.code || '').replace(/\D/g, '');
    if (!phone) return res.status(400).json({ error: 'Enter a valid mobile number.' });
    if (code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit code.' });

    const row = await one(
      `SELECT id, code_hash, expires_at, attempts, verified
       FROM trufynd.verifications
       WHERE user_id = $1 AND phone = $2
       ORDER BY created_at DESC LIMIT 1`,
      [req.user.id, phone.e164],
    );
    if (!row) return res.status(400).json({ error: 'Request a code first.' });
    if (row.verified) return res.status(400).json({ error: 'This number is already verified.' });
    if (new Date(row.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'This code has expired. Request a new one.' });
    }
    if (row.attempts >= 3) {
      return res.status(429).json({ error: 'Too many incorrect attempts. Request a new code.' });
    }

    if (row.code_hash !== hashCode(phone.e164, code)) {
      await query(`UPDATE trufynd.verifications SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
      const remaining = 2 - row.attempts;
      return res.status(400).json({ error: `That code is incorrect. ${Math.max(0, remaining)} attempt(s) left.` });
    }

    await query(`UPDATE trufynd.verifications SET verified = true WHERE id = $1`, [row.id]);
    await query(
      `UPDATE trufynd.users SET phone = $1, phone_verified_at = now() WHERE id = $2`,
      [phone.e164, req.user.id],
    );
    await query(
      `INSERT INTO trufynd.alerts (user_id, kind, title, message)
       VALUES ($1,'verify','Phone number verified',$2)`,
      [req.user.id, `${phone.local} is now verified. A Verified badge will appear on your listings in the demo workspace.`],
    );

    return res.json({
      verified: true,
      phone: phone.e164,
      masked: maskPhone(phone.e164),
      badge: 'Verified seller',
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/verify/status', requireAuth, async (req, res, next) => {
  try {
    const user = await one(`SELECT phone, phone_verified_at FROM trufynd.users WHERE id = $1`, [req.user.id]);
    const pending = await one(
      `SELECT phone, expires_at, attempts FROM trufynd.verifications
       WHERE user_id = $1 AND verified = false ORDER BY created_at DESC LIMIT 1`,
      [req.user.id],
    );
    return res.json({
      phone: user?.phone || null,
      masked: user?.phone ? maskPhone(user.phone) : null,
      verified: Boolean(user?.phone_verified_at),
      verifiedAt: user?.phone_verified_at || null,
      pending: pending
        ? { phone: pending.phone, masked: maskPhone(pending.phone), expiresAt: pending.expires_at, attempts: pending.attempts }
        : null,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
