import { Message } from '../models/index.js';
import { ApiError, ok, created, escapeRegex, pagination, clientIp } from '../utils/http.js';
import { inBackground } from '../utils/background.js';
import { notifyMessage } from '../services/mailer.js';

// POST /contact (public)
export async function createMessage(req, res) {
  const message = await Message.create({
    ...req.body,
    status: 'new',
    meta: { ip: clientIp(req), userAgent: (req.get('user-agent') || '').slice(0, 500) },
  });
  inBackground(notifyMessage(message.toObject()).catch((err) => console.error('[contact] notify failed:', err.message)));
  created(res, { id: String(message._id) });
}

export async function listMessages(req, res) {
  const query = req.validatedQuery || {};
  const { page, limit, skip } = pagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = ['name', 'email', 'phone', 'subject', 'message'].map((f) => ({ [f]: rx }));
  }
  const [items, total] = await Promise.all([
    Message.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Message.countDocuments(filter),
  ]);
  ok(res, items, { page, limit, total });
}

export async function getMessage(req, res) {
  const message = await Message.findById(req.params.id);
  if (!message) throw ApiError.notFound('Message not found');
  ok(res, message);
}

export async function updateMessage(req, res) {
  const message = await Message.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!message) throw ApiError.notFound('Message not found');
  ok(res, message);
}

export async function deleteMessage(req, res) {
  const message = await Message.findByIdAndDelete(req.params.id);
  if (!message) throw ApiError.notFound('Message not found');
  ok(res, { id: String(message._id), deleted: true });
}
