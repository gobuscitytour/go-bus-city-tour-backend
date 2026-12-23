import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

const FaqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    category: { type: String, trim: true, lowercase: true, default: 'general' },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  baseOptions
);

FaqSchema.index({ published: 1, category: 1, order: 1 });
FaqSchema.index({ question: 1 });

export const Faq = mongoose.models.Faq || mongoose.model('Faq', FaqSchema);
