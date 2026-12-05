import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { one, query } from '../db.js';
import { clearSession, setSession } from '../middleware/auth.js';

const router = Router();

const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    phone: row.phone || null,
    phoneVerified: Boolean(row.phone_verified_at),
    createdAt: row.created_at,
  };
}

router.post('/register', authLimit, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 160);
    const password = String(req.body?.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const exists = await one('SELECT id FROM trufynd.users WHERE lower(email) = $1', [email]);
    if (exists) return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });

    const hash = await bcrypt.hash(password, 12);
    const row = await one(
      `INSERT INTO trufynd.users (email, name, password_hash)
       VALUES ($1,$2,$3) RETURNING id, email, name, role, phone, phone_verified_at, created_at`,
      [email, name, hash],
    );
    await query(
      `INSERT INTO trufynd.alerts (user_id, kind, title, message)
       VALUES ($1,'system','Welcome to Trufynd',$2)`,
      [row.id, 'Search 69,000+ listings, open any trust report, and save the ones you want us to watch.'],
    );
    setSession(res, row);
    return res.status(201).json({ user: publicUser(row) });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimit, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' });

    const row = await one(
      `SELECT id, email, name, role, phone, phone_verified_at, created_at, password_hash
       FROM trufynd.users WHERE lower(email) = $1`,
      [email],
    );
    const ok = row ? await bcrypt.compare(password, row.password_hash) : false;
    if (!ok) return res.status(401).json({ error: 'Email or password is incorrect.' });

    setSession(res, row);
    return res.json({ user: publicUser(row) });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', async (req, res, next) => {
  try {
    if (!req.user) return res.json({ user: null });
    const row = await one(
      `SELECT id, email, name, role, phone, phone_verified_at, created_at
       FROM trufynd.users WHERE id = $1`,
      [req.user.id],
    );
    if (!row) return res.json({ user: null });
    return res.json({ user: publicUser(row) });
  } catch (err) {
    return next(err);
  }
});

export default router;
