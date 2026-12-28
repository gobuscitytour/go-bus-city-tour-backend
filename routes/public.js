import { Router } from 'express';
import { z } from 'zod';
import { dbStatus, isDbConnected } from '../config/db.js';
import { requireDb, honeypot, noStore } from '../middleware/guards.js';
import { formLimiter, searchLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { quoteCreateSchema } from '../validators/quote.js';
import { messageCreateSchema } from '../validators/message.js';
import * as content from '../controllers/content.js';
import { getSettings } from '../controllers/settings.js';
import { getPublicAgent } from '../controllers/agent.js';
import { createQuote } from '../controllers/quotes.js';
import { geocode } from '../controllers/geocode.js';
import { reqText } from '../validators/common.js';
import { createMessage } from '../controllers/messages.js';

const r = Router();

// Opening the API root in a browser: say it is running and where to look next.
r.get('/', (req, res) => {
  const base = req.baseUrl;
  res.set('Cache-Control', 'no-store');
  res.json({
    data: {
      message: 'GoBus API is running',
      db: isDbConnected() ? 'connected' : 'disconnected',
      try: ['hello', 'health/db', 'services', 'trip-options', 'faqs', 'areas', 'reviews', 'posts', 'pricing', 'settings', 'agent'].map((x) => `${base}/${x}`),
    },
  });
});

// Quick "is the API up?" check.
r.get('/hello', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ data: { message: 'Hello from the GoBus API', time: new Date().toISOString() } });
});

// Pings MongoDB: 200 when it answers, 503 when it does not.
r.get('/health/db', async (_req, res) => {
  const db = await dbStatus();
  res.set('Cache-Control', 'no-store');
  res.status(db.connected ? 200 : 503).json({ data: db });
});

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

// Public reads: always fresh, DB required.
const read = [noStore, requireDb];
r.get('/settings', ...read, getSettings);
r.get('/agent', ...read, getPublicAgent);
r.get('/services', ...read, content.listServices);
r.get('/services/:slug', ...read, content.getService);
r.get('/trip-options', ...read, content.listTripOptions);
r.get('/faqs', ...read, content.listFaqs);
r.get('/areas', ...read, content.listAreas);
r.get('/reviews', ...read, content.listReviews);
r.get('/pricing', ...read, content.listPricing);
r.get('/posts', ...read, content.listPosts);
r.get('/posts/:slug', ...read, content.getPost);

// Address search for the quote forms (no DB needed).
r.post('/geocode', searchLimiter, validate({ body: z.object({ q: reqText(200) }) }), geocode);

// Forms: rate limit -> honeypot -> validation -> DB check -> save.
r.post('/quotes', formLimiter, honeypot, validate({ body: quoteCreateSchema }), requireDb, createQuote);
r.post('/contact', formLimiter, honeypot, validate({ body: messageCreateSchema }), requireDb, createMessage);

export default r;
