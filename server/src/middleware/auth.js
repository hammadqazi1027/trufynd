import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signToken(user) {
  return jwt.sign(
    { sub: String(user.id), email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: '7d' },
  );
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function setSession(res, user) {
  const token = signToken(user);
  res.cookie(config.cookieName, token, cookieOptions());
  return token;
}

export function clearSession(res) {
  res.clearCookie(config.cookieName, { ...cookieOptions(), maxAge: undefined });
}

function readToken(req) {
  if (req.cookies?.[config.cookieName]) return req.cookies[config.cookieName];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return null;
}

export function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: Number(payload.sub), email: payload.email, name: payload.name };
  } catch {
    // Ignore invalid or expired tokens for public routes.
  }
  return next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  return next();
}
