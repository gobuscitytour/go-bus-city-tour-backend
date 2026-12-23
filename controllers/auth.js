import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { AdminUser } from '../models/index.js';
import { signToken } from '../middleware/auth.js';
import { ApiError, ok } from '../utils/http.js';

let googleClient = null;
const google = () => (googleClient ||= new OAuth2Client(env.GOOGLE_CLIENT_ID));

// Find an active AdminUser, or auto-create an owner if the email is in ADMIN_EMAILS.
async function resolveAdmin(email, profile = {}) {
  const normalized = email.toLowerCase();
  let user = await AdminUser.findOne({ email: normalized });
  const allowListed = env.ADMIN_EMAILS.includes(normalized);

  if (!user) {
    if (!allowListed) throw ApiError.forbidden('This account is not allowed to access the admin panel');
    user = new AdminUser({ email: normalized, role: 'owner', active: true });
  } else if (!user.active) {
    throw ApiError.forbidden('This account has been deactivated');
  }

  if (profile.name && !user.name) user.name = profile.name;
  if (profile.picture) user.picture = profile.picture;
  if (profile.googleId) user.googleId = profile.googleId;
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

const session = (user) => ({ token: signToken(user), user });

// POST /auth/google { credential }
export async function googleLogin(req, res) {
  if (!env.GOOGLE_CLIENT_ID) throw ApiError.unavailable('google_not_configured', 'Google sign-in is not configured on the server');
  let payload;
  try {
    const ticket = await google().verifyIdToken({ idToken: req.body.credential, audience: env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'invalid_credential', 'Google sign-in could not be verified');
  }
  if (!payload?.email || payload.email_verified === false) throw new ApiError(401, 'invalid_credential', 'Google account email is not verified');

  const user = await resolveAdmin(payload.email, { name: payload.name, picture: payload.picture, googleId: payload.sub });
  ok(res, session(user));
}

// POST /auth/dev-login { email }  (NODE_ENV=development && ALLOW_DEV_LOGIN=true only)
export async function devLogin(req, res) {
  if (!env.devLoginEnabled) throw ApiError.notFound('Route not found');
  const user = await resolveAdmin(req.body.email);
  ok(res, session(user));
}

// GET /auth/me
export function me(req, res) {
  ok(res, req.user);
}
