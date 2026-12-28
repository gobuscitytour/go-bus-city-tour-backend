import express, { Router } from 'express';
import { noStore } from '../middleware/guards.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listQuery, reorderBody, idParams } from '../validators/common.js';
import { contentSchemas } from '../validators/content.js';
import { agentSchema } from '../validators/agent.js';
import { settingsSchema } from '../validators/settings.js';
import { quoteUpdateSchema, quoteListQuery } from '../validators/quote.js';
import { messageUpdateSchema, messageListQuery } from '../validators/message.js';
import { userCreateSchema, userUpdateSchema } from '../validators/auth.js';
import { resources, RESOURCE_NAMES } from '../controllers/content.js';
import { getAgent, updateAgent } from '../controllers/agent.js';
import { getSettings, updateSettings } from '../controllers/settings.js';
import * as quotes from '../controllers/quotes.js';
import * as messages from '../controllers/messages.js';
import * as users from '../controllers/users.js';
import { uploadAdminImage } from '../controllers/uploads.js';
import { MAX_IMAGE_BYTES } from '../services/cloudinary.js';
import { getStats } from '../controllers/stats.js';

const r = Router();

// Every admin route: no caching, valid Bearer JWT, active AdminUser (also checks auth config + DB).
r.use(noStore, requireAuth);

const id = validate({ params: idParams });

r.get('/stats', getStats);

r.get('/settings', getSettings);
r.put('/settings', validate({ body: settingsSchema }), updateSettings);
r.get('/agent', getAgent);
r.put('/agent', validate({ body: agentSchema }), updateAgent);

r.post('/uploads', express.raw({ type: 'image/*', limit: MAX_IMAGE_BYTES }), uploadAdminImage);

r.get('/quotes', validate({ query: quoteListQuery }), quotes.listQuotes);
r.get('/quotes/:id', id, quotes.getQuote);
r.patch('/quotes/:id', id, validate({ body: quoteUpdateSchema }), quotes.updateQuote);
r.delete('/quotes/:id', id, quotes.deleteQuote);
r.post('/quotes/:id/moovs', id, quotes.pushToMoovs);

r.get('/messages', validate({ query: messageListQuery }), messages.listMessages);
r.get('/messages/:id', id, messages.getMessage);
r.patch('/messages/:id', id, validate({ body: messageUpdateSchema }), messages.updateMessage);
r.delete('/messages/:id', id, messages.deleteMessage);

const owner = requireRole('owner');
r.get('/users', owner, users.listUsers);
r.post('/users', owner, validate({ body: userCreateSchema }), users.createUser);
r.get('/users/:id', owner, id, users.getUser);
r.patch('/users/:id', owner, id, validate({ body: userUpdateSchema }), users.updateUser);
r.delete('/users/:id', owner, id, users.deleteUser);

// Content resources: services, trip-options, faqs, areas, reviews, posts, pricing.
for (const name of RESOURCE_NAMES) {
  const c = resources[name];
  const s = contentSchemas[name];
  const base = `/${name}`;
  r.get(base, validate({ query: listQuery }), c.list);
  r.post(base, validate({ body: s.create }), c.create);
  r.patch(`${base}/reorder`, validate({ body: reorderBody }), c.reorder); // before /:id
  r.get(`${base}/:id`, id, c.get);
  r.patch(`${base}/:id`, id, validate({ body: s.update }), c.update);
  r.delete(`${base}/:id`, id, c.remove);
}

export default r;
