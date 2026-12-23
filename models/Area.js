import mongoose from 'mongoose';
import { baseOptions, SLUG_RE } from './shared.js';

const PlaceSchema = new mongoose.Schema(
  { name: { type: String, required: true, trim: true }, dropValue: { type: String, trim: true, default: '' } },
  { _id: false }
);

const AreaSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: SLUG_RE },
    title: { type: String, required: true, trim: true },
    titleEm: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    label: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    places: { type: [PlaceSchema], default: [] },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  baseOptions
);

AreaSchema.index({ published: 1, order: 1 });

export const Area = mongoose.models.Area || mongoose.model('Area', AreaSchema);
