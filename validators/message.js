import { z } from 'zod';
import { text, reqText, email } from './common.js';
import { MESSAGE_STATUSES } from '../models/Message.js';

export const messageCreateSchema = z.object({
  name: reqText(120),
  email: email(),
  phone: text(40).optional(),
  subject: text(200).optional(),
  message: reqText(5000),
});

export const messageUpdateSchema = z
  .object({ status: z.enum(MESSAGE_STATUSES) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const messageListQuery = z.object({
  status: z.enum(MESSAGE_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
