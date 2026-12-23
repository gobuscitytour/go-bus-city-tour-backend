import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

const ReviewSchema = new mongoose.Schema(
  {
    quoteHtml: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    context: { type: String, trim: true, default: '' },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    image: {
      src: { type: String, trim: true, default: '' },
      alt: { type: String, trim: true, default: '' },
    },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  baseOptions
);

ReviewSchema.index({ published: 1, order: 1 });

export const Review = mongoose.models.Review || mongoose.model('Review', ReviewSchema);
