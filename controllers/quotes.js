import { Quote } from '../models/index.js';
import { ApiError, ok, created, escapeRegex, pagination, clientIp } from '../utils/http.js';
import { inBackground } from '../utils/background.js';
import { notifyQuote } from '../services/mailer.js';
import { pushQuoteToMoovs } from '../services/moovs.js';

// POST /quotes (public)
export async function createQuote(req, res) {
  const { page, ...data } = req.body;
  const quote = await Quote.create({
    ...data,
    source: data.source || 'hero',
    status: 'new',
    meta: { ip: clientIp(req), userAgent: (req.get('user-agent') || '').slice(0, 500), page: page || req.get('referer') || '' },
  });
  // Emails run after the response; failures are logged only.
  inBackground(notifyQuote(quote.toObject()).catch((err) => console.error('[quotes] notify failed:', err.message)));
  created(res, { id: String(quote._id) });
}

// GET /admin/quotes?status&q&page&limit
export async function listQuotes(req, res) {
  const query = req.validatedQuery || {};
  const { page, limit, skip } = pagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = ['name', 'email', 'phone', 'pickup', 'drop', 'service', 'notes'].map((f) => ({ [f]: rx }));
  }
  const [items, total] = await Promise.all([
    Quote.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Quote.countDocuments(filter),
  ]);
  ok(res, items, { page, limit, total });
}

export async function getQuote(req, res) {
  const quote = await Quote.findById(req.params.id);
  if (!quote) throw ApiError.notFound('Quote not found');
  ok(res, quote);
}

// PATCH /admin/quotes/:id  { status, adminNotes }
export async function updateQuote(req, res) {
  const quote = await Quote.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!quote) throw ApiError.notFound('Quote not found');
  ok(res, quote);
}

export async function deleteQuote(req, res) {
  const quote = await Quote.findByIdAndDelete(req.params.id);
  if (!quote) throw ApiError.notFound('Quote not found');
  ok(res, { id: String(quote._id), deleted: true });
}

// POST /admin/quotes/:id/moovs
export async function pushToMoovs(req, res) {
  const quote = await Quote.findById(req.params.id);
  if (!quote) throw ApiError.notFound('Quote not found');
  if (quote.moovs?.requestId) {
    throw ApiError.conflict('This quote was already sent to Moovs', { requestId: quote.moovs.requestId, orderNumber: quote.moovs.orderNumber });
  }
  try {
    const result = await pushQuoteToMoovs(quote.toObject());
    quote.moovs = { requestId: result.requestId, orderNumber: result.orderNumber, syncedAt: new Date(), error: '' };
    if (quote.status === 'new') quote.status = 'quoted';
    await quote.save();
    ok(res, quote, { customerUrl: result.customerUrl });
  } catch (err) {
    if (err.code !== 'moovs_not_configured') {
      quote.set('moovs.error', String(err.message).slice(0, 1000));
      await quote.save().catch(() => {});
    }
    throw err;
  }
}
