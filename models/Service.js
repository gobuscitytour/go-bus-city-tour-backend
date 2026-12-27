import mongoose from 'mongoose';
import { ImageSchema, SeoSchema, baseOptions, SLUG_RE } from './shared.js';

const ServiceSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: SLUG_RE },
    title: { type: String, required: true, trim: true },
    serviceName: { type: String, required: true, trim: true },
    summary: { type: String, trim: true, default: '' },
    tagline: {
      highlight: { type: String, trim: true, default: '' },
      rest: { type: String, trim: true, default: '' },
      em: { type: String, trim: true, default: '' },
    },
    image: { type: ImageSchema, default: () => ({}) },
    menu: {
      show: { type: Boolean, default: false }, // listed in the header dropdown and footer
      label: { type: String, trim: true, default: '' }, // empty = title
      note: { type: String, trim: true, default: '' },
    },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
    seo: { type: SeoSchema, default: undefined },
  },
  baseOptions
);

ServiceSchema.index({ published: 1, order: 1 });
ServiceSchema.index({ featured: 1, published: 1, order: 1 });

export const Service = mongoose.models.Service || mongoose.model('Service', ServiceSchema);
