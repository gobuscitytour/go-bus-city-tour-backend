import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AdminUser } from '../models/index.js';
import { ApiError } from '../utils/http.js';
import { isDbConnected } from '../config/db.js';

export function signToken(user) {
  if (!env.authConfigured) throw ApiError.unavailable('auth_not_configured', 'Authentication is not configured on the server');
  return jwt.sign({ sub: String(user._id), email: user.email, role: user.role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

// Verifies `Authorization: Bearer <jwt>` and loads the active AdminUser into req.user.
export async function requireAuth(req, _res, next) {
  if (!env.authConfigured) throw ApiError.unavailable('auth_not_configured', 'Authentication is not configured on the server');
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) throw ApiError.unauthorized('Missing bearer token');

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    throw new ApiError(401, err.name === 'TokenExpiredError' ? 'token_expired' : 'invalid_token', 'Invalid or expired token');
  }

  if (!isDbConnected()) throw ApiError.unavailable('db_unavailable', 'Database is not available');
  const user = await AdminUser.findById(payload.sub);
  if (!user || !user.active) throw ApiError.unauthorized('User not found or deactivated');
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden(`Requires role: ${roles.join(' or ')}`));
    next();
  };
}
