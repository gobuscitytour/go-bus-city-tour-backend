// Error type + response helpers that produce the contract envelopes:
// success { data, meta? }   error { error: { code, message, details? } }

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = 'Bad request', details) { return new ApiError(400, 'bad_request', message, details); }
  static unauthorized(message = 'Authentication required') { return new ApiError(401, 'unauthorized', message); }
  static forbidden(message = 'You do not have permission to do this') { return new ApiError(403, 'forbidden', message); }
  static notFound(message = 'Not found') { return new ApiError(404, 'not_found', message); }
  static conflict(message = 'Conflict', details) { return new ApiError(409, 'conflict', message, details); }
  static unavailable(code, message) { return new ApiError(503, code, message); }
}

export function ok(res, data, meta, status = 200) {
  const body = { data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function created(res, data) {
  return ok(res, data, undefined, 201);
}

export function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ?page=&limit= with sane bounds.
export function pagination(query, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || '';
}
