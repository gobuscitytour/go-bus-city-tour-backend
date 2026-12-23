import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/http.js';
import { env } from '../config/env.js';

export function notFound(req, _res, next) {
  next(new ApiError(404, 'not_found', `Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`));
}

export function zodDetails(err) {
  return err.issues.map((i) => ({ path: i.path.join('.'), message: i.message, code: i.code }));
}

function normalize(err) {
  if (err instanceof ApiError) return err;
  if (err instanceof ZodError) return new ApiError(400, 'validation_error', 'Some fields are missing or invalid', zodDetails(err));
  if (err instanceof mongoose.Error.CastError) return new ApiError(400, 'invalid_id', `Invalid value for ${err.path}`, { path: err.path, value: String(err.value) });
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    return new ApiError(400, 'validation_error', 'Some fields are missing or invalid', details);
  }
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyValue || err.keyPattern || {});
    return new ApiError(409, 'duplicate_key', `A record with this ${fields.join(', ') || 'value'} already exists`, { fields, value: err.keyValue });
  }
  if (err?.type === 'entity.parse.failed') return new ApiError(400, 'invalid_json', 'Request body is not valid JSON');
  if (err?.type === 'entity.too.large') return new ApiError(413, 'payload_too_large', 'Request body is too large');
  if (err instanceof mongoose.Error.MongooseServerSelectionError || err?.name === 'MongoNotConnectedError') {
    return new ApiError(503, 'db_unavailable', 'Database is not available');
  }
  const status = Number(err?.status || err?.statusCode) || 500;
  if (status >= 400 && status < 500) return new ApiError(status, err.code && typeof err.code === 'string' ? err.code : 'bad_request', err.message);
  return new ApiError(500, 'internal_error', 'Something went wrong');
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  const apiErr = normalize(err);
  if (!(err instanceof ApiError) && apiErr.status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  else if (apiErr.status >= 500) console.warn(`[error] ${req.method} ${req.originalUrl}: ${apiErr.code}`);
  if (res.headersSent) return;
  res.set('Cache-Control', 'no-store'); // never cache errors (e.g. a 503 on a public GET)
  const body = { error: { code: apiErr.code, message: apiErr.message } };
  if (apiErr.details !== undefined) body.error.details = apiErr.details;
  if (apiErr.status >= 500 && env.isDev && !(err instanceof ApiError)) body.error.details = { reason: err?.message };
  res.status(apiErr.status).json(body);
}
