import { z } from 'zod';
import { text, reqText, email } from './common.js';
import { QUOTE_STATUSES } from '../models/Quote.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Accept the contract value ("one-way") and the form button labels ("One way").
const tripType = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s_]+/g, '-') : v),
  z.enum(['one-way', 'round-trip', 'hourly'], { message: 'Choose one way, round trip or hourly' })
);

// Accept "HH:mm" (24h) and "9:00am" / "9:00 PM"; always store HH:mm 24h.
export function to24h(value) {
  if (typeof value !== 'string') return value;
  const v = value.trim().toLowerCase();
  let m = v.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${m[2]}` : value;
  }
  m = v.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (m) {
    let h = Number(m[1]);
    const min = m[2] ?? '00';
    if (h < 1 || h > 12 || Number(min) > 59) return value;
    if (m[3] === 'am' && h === 12) h = 0;
    if (m[3] === 'pm' && h !== 12) h += 12;
    return `${String(h).padStart(2, '0')}:${min}`;
  }
  return value;
}

const time = z.preprocess(to24h, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24h)'));
const date = z.string().trim().regex(DATE_RE, 'Use YYYY-MM-DD').refine((d) => !Number.isNaN(Date.parse(d)), 'Invalid date');
const optional = (schema) => z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

export const quoteCreateSchema = z
  .object({
    tripType,
    pickup: reqText(1000),
    pickupCoords: text(60).optional(),
    drop: text(1000).optional(),
    dropCoords: text(60).optional(),
    date,
    time,
    returnDate: optional(date),
    returnTime: optional(time),
    hours: text(40).optional(),
    stops: text(2000).optional(),
    passengers: z.coerce.number().int().min(1, 'At least 1 passenger').max(500),
    name: reqText(120),
    email: email(),
    phone: text(40).optional(),
    service: text(120).optional(),
    notes: text(3000).optional(),
    source: z.enum(['hero', 'calendar']).optional(),
    page: text(300).optional(),
  })
  .superRefine((q, ctx) => {
    if ((q.tripType === 'one-way' || q.tripType === 'round-trip') && !q.drop) {
      ctx.addIssue({ code: 'custom', path: ['drop'], message: 'Drop-off is required for one way and round trip' });
    }
    if (q.tripType === 'round-trip') {
      if (!q.returnDate) ctx.addIssue({ code: 'custom', path: ['returnDate'], message: 'Return date is required for round trip' });
      if (!q.returnTime) ctx.addIssue({ code: 'custom', path: ['returnTime'], message: 'Return time is required for round trip' });
      if (q.returnDate && q.returnTime && `${q.returnDate}T${q.returnTime}` <= `${q.date}T${q.time}`) {
        ctx.addIssue({ code: 'custom', path: ['returnDate'], message: 'Return must be after the pickup' });
      }
    }
    if (q.tripType === 'hourly' && !q.hours) {
      ctx.addIssue({ code: 'custom', path: ['hours'], message: 'Hours are required for hourly trips' });
    }
  });

export const quoteUpdateSchema = z
  .object({ status: z.enum(QUOTE_STATUSES).optional(), adminNotes: text(5000).optional() })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const quoteListQuery = z.object({
  status: z.enum(QUOTE_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
