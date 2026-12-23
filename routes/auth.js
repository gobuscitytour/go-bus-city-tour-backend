import { Router } from 'express';
import { env } from '../config/env.js';
import { requireDb, requireAuthConfig, noStore } from '../middleware/guards.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { googleLoginSchema, devLoginSchema } from '../validators/auth.js';
import { googleLogin, devLogin, me } from '../controllers/auth.js';
import { ApiError } from '../utils/http.js';

const r = Router();
r.use(noStore);

r.post('/google', authLimiter, requireAuthConfig, validate({ body: googleLoginSchema }), requireDb, googleLogin);

// Only exists when NODE_ENV=development and ALLOW_DEV_LOGIN=true; otherwise behaves as an unknown route.
r.post(
  '/dev-login',
  (req, _res, next) => next(env.devLoginEnabled ? undefined : new ApiError(404, 'not_found', `Route not found: POST ${req.originalUrl}`)),
  authLimiter,
  requireAuthConfig,
  validate({ body: devLoginSchema }),
  requireDb,
  devLogin
);

r.get('/me', requireAuth, me);

export default r;
