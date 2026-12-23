import { isDbConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/http.js';

// 503 db_unavailable whenever Mongo is not connected (no MONGODB_URI, or connection lost).
export function requireDb(_req, _res, next) {
  if (!isDbConnected()) return next(ApiError.unavailable('db_unavailable', 'Database is not available'));
  next();
}

// 503 auth_not_configured when JWT_SECRET is empty: never sign or verify with an empty secret.
export function requireAuthConfig(_req, _res, next) {
  if (!env.authConfigured) return next(ApiError.unavailable('auth_not_configured', 'Authentication is not configured on the server'));
  next();
}

// Honeypot: the hidden `website` field must be empty. Bots get a fake success and nothing is saved.
export function honeypot(req, res, next) {
  const trap = req.body?.website;
  if (typeof trap === 'string' && trap.trim() !== '') {
    return res.status(201).json({ data: { id: null } });
  }
  next();
}

// Contract: public GETs are cacheable.
export function publicCache(req, res, next) {
  if (req.method === 'GET') res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=600');
  next();
}

export function noStore(_req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}
