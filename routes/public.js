import { Router } from 'express';
import { isDbConnected } from '../config/db.js';
import { requireDb, honeypot, publicCache } from '../middleware/guards.js';
import { formLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { quoteCreateSchema } from '../validators/quote.js';
import { messageCreateSchema } from '../validators/message.js';
import * as content from '../controllers/content.js';
import { getSettings } from '../controllers/settings.js';
import { createQuote } from '../controllers/quotes.js';
import { createMessage } from '../controllers/messages.js';

const r = Router();

// Health is never cached and never needs the DB.
r.get('/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    data: {
      status: 'ok',
      db: isDbConnected() ? 'connected' : 'disconnected',
      uptime: Math.round(process.uptime()),
    },
  });
});

// Public reads: cacheable, DB required.
const read = [publicCache, requireDb];
r.get('/settings', ...read, getSettings);
r.get('/services', ...read, content.listServices);
r.get('/services/:slug', ...read, content.getService);
r.get('/trip-options', ...read, content.listTripOptions);
r.get('/faqs', ...read, content.listFaqs);
r.get('/areas', ...read, content.listAreas);
r.get('/reviews', ...read, content.listReviews);
r.get('/posts', ...read, content.listPosts);
r.get('/posts/:slug', ...read, content.getPost);

// Forms: rate limit -> honeypot -> validation -> DB check -> save.
r.post('/quotes', formLimiter, honeypot, validate({ body: quoteCreateSchema }), requireDb, createQuote);
r.post('/contact', formLimiter, honeypot, validate({ body: messageCreateSchema }), requireDb, createMessage);

export default r;
