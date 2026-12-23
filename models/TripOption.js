import mongoose from 'mongoose';
import { ImageSchema, baseOptions } from './shared.js';

export const TRIP_KEYS = ['one-way', 'round-trip', 'hourly'];

const TripOptionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, enum: TRIP_KEYS },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    badge: {
      symbol: { type: String, trim: true, default: '' },
      label: { type: String, trim: true, default: '' },
    },
    bestFor: { type: [String], default: [] },
    quoteValue: { type: String, trim: true, default: '' },
    image: { type: ImageSchema, default: () => ({}) },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  baseOptions
);

TripOptionSchema.index({ published: 1, order: 1 });

export const TripOption = mongoose.models.TripOption || mongoose.model('TripOption', TripOptionSchema);
