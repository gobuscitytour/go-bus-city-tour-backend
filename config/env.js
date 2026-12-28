// Loads backend/.env (if present) and exposes a validated, typed config object.
// Empty secrets are allowed: the matching features switch off and report 503 instead of crashing.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env'), quiet: true });

const str = (def = '') => z.string().trim().optional().transform((v) => (v === undefined || v === '' ? def : v));
const int = (def) => str(String(def)).pipe(z.coerce.number().int().nonnegative());
const bool = (def) => str(String(def)).transform((v) => ['1', 'true', 'yes', 'on'].includes(v.toLowerCase()));
const list = () => str('').transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).catch('development'),
  PORT: int(4000),
  API_PREFIX: str('/api/v1').transform((v) => '/' + v.replace(/^\/+|\/+$/g, '')),

  MONGODB_URI: str(''),
  MONGODB_DB: str(''),

  CORS_ORIGINS: list(),

  JWT_SECRET: str(''),
  JWT_EXPIRES_IN: str('7d'),
  GOOGLE_CLIENT_ID: str(''),
  ADMIN_EMAILS: list().transform((a) => a.map((e) => e.toLowerCase())),
  ALLOW_DEV_LOGIN: bool(false),

  SMTP_HOST: str(''),
  SMTP_PORT: int(587),
  SMTP_SECURE: bool(false),
  SMTP_USER: str(''),
  SMTP_PASS: str(''),
  MAIL_FROM: str(''),
  ADMIN_NOTIFY_EMAIL: str(''),

  FRONTEND_URL: str('http://localhost:3000').transform((v) => v.replace(/\/+$/, '')),
  FRONTEND_REVALIDATE_URL: str(''),
  REVALIDATE_SECRET: str(''),

  MOOVS_API_BASE: str('https://api-production-v2.moovs.app/v0').transform((v) => v.replace(/\/+$/, '')),
  MOOVS_API_TOKEN: str(''),
  GOOGLE_MAPS_API_KEY: str(''),

  CLOUDINARY_CLOUD_NAME: str(''),
  CLOUDINARY_API_KEY: str(''),
  CLOUDINARY_API_SECRET: str(''),
  CLOUDINARY_FOLDER: str('gobus').transform((v) => v.replace(/^\/+|\/+$/g, '')),

  RATE_LIMIT_WINDOW_MIN: int(15),
  RATE_LIMIT_MAX: int(10),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('[env] Invalid environment variables:');
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

const e = parsed.data;

export const env = Object.freeze({
  ...e,
  isDev: e.NODE_ENV === 'development',
  isProd: e.NODE_ENV === 'production',
  dbConfigured: Boolean(e.MONGODB_URI),
  authConfigured: Boolean(e.JWT_SECRET),
  mailConfigured: Boolean(e.SMTP_HOST),
  cloudinaryConfigured: Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET),
  moovsConfigured: Boolean(e.MOOVS_API_TOKEN),
  devLoginEnabled: e.NODE_ENV === 'development' && e.ALLOW_DEV_LOGIN,
});

export function warnMissingConfig(log = console) {
  if (!env.dbConfigured) log.warn('[env] MONGODB_URI is empty: running without a database (DB routes return 503 db_unavailable).');
  if (!env.authConfigured) log.warn('[env] JWT_SECRET is empty: auth and admin routes return 503 auth_not_configured.');
  else if (env.JWT_SECRET.length < 32) log.warn('[env] JWT_SECRET is shorter than 32 characters: use a long random value.');
  if (!env.GOOGLE_CLIENT_ID) log.warn('[env] GOOGLE_CLIENT_ID is empty: POST /auth/google is disabled.');
  if (!env.mailConfigured) log.warn('[env] SMTP_HOST is empty: emails are skipped (logged only).');
  if (!env.REVALIDATE_SECRET || !env.FRONTEND_REVALIDATE_URL) log.warn('[env] REVALIDATE_SECRET or FRONTEND_REVALIDATE_URL is empty: frontend revalidation is skipped.');
  if (!env.cloudinaryConfigured) log.warn('[env] CLOUDINARY_ values are missing: image upload is switched off.');
  if (!env.moovsConfigured) log.warn('[env] MOOVS_API_TOKEN is empty: "push to Moovs" returns moovs_not_configured.');
}
