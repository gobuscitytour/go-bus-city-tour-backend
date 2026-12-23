import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

export const MESSAGE_STATUSES = ['new', 'read', 'replied', 'archived'];

const s = { type: String, trim: true, default: '' };

const MessageSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    email: { type: String, trim: true, lowercase: true, required: true },
    phone: s,
    subject: s,
    message: { type: String, trim: true, required: true },
    status: { type: String, enum: MESSAGE_STATUSES, default: 'new' },
    meta: { ip: s, userAgent: s },
  },
  baseOptions
);

MessageSchema.index({ status: 1, createdAt: -1 });
MessageSchema.index({ createdAt: -1 });

export const Message = mongoose.models.Message || mongoose.model('Message', MessageSchema);
