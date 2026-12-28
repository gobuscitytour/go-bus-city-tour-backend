import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const handler = (_req, res, _next, options) =>
  res.status(options.statusCode).json({ error: { code: 'rate_limited', message: 'Too many requests, please try again later.' } });

const base = { standardHeaders: 'draft-8', legacyHeaders: false, handler };

// Public form submissions (POST /quotes, POST /contact).
export const formLimiter = rateLimit({
  ...base,
  windowMs: env.RATE_LIMIT_WINDOW_MIN * 60 * 1000,
  limit: env.RATE_LIMIT_MAX,
});

// Address search while typing.
export const searchLimiter = rateLimit({ ...base, windowMs: 60 * 1000, limit: 60 });

// Sign-in endpoints.
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
});
