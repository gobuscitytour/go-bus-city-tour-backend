import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

export const QUOTE_STATUSES = ['new', 'contacted', 'quoted', 'booked', 'closed'];
export const QUOTE_TRIP_TYPES = ['one-way', 'round-trip', 'hourly'];
export const QUOTE_SOURCES = ['hero', 'calendar'];

const s = { type: String, trim: true, default: '' };

const QuoteSchema = new mongoose.Schema(
  {
    tripType: { type: String, enum: QUOTE_TRIP_TYPES, required: true },
    pickup: { type: String, trim: true, required: true },
    pickupCoords: s, // "lat,lon"
    drop: s,
    dropCoords: s,
    date: { type: String, required: true }, // YYYY-MM-DD
    time: { type: String, required: true }, // HH:mm (24h)
    returnDate: s,
    returnTime: s,
    hours: s, // "2 hours" ... "12 hours" | "Not sure yet"
    stops: s,
    passengers: { type: Number, min: 1, max: 500, required: true },
    name: { type: String, trim: true, required: true },
    email: { type: String, trim: true, lowercase: true, required: true },
    phone: s,
    service: s,
    notes: s,
    source: { type: String, enum: QUOTE_SOURCES, default: 'hero' },
    status: { type: String, enum: QUOTE_STATUSES, default: 'new' },
    adminNotes: s,
    moovs: {
      requestId: s,
      orderNumber: s,
      syncedAt: { type: Date, default: null },
      error: s,
    },
    meta: { ip: s, userAgent: s, page: s },
  },
  baseOptions
);

QuoteSchema.index({ status: 1, createdAt: -1 });
QuoteSchema.index({ createdAt: -1 });
QuoteSchema.index({ email: 1 });

export const Quote = mongoose.models.Quote || mongoose.model('Quote', QuoteSchema);
