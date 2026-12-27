import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

// One bus on the /pricing page. Prices are free text ("$845–$1,145") so the client can write ranges.
const PricingSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    seats: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    rates: {
      type: [new mongoose.Schema({ label: { type: String, trim: true, default: '' }, price: { type: String, trim: true, default: '' } }, { _id: false })],
      default: [],
    },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { ...baseOptions, collection: 'pricing' }
);

PricingSchema.index({ published: 1, order: 1 });

export const Pricing = mongoose.models.Pricing || mongoose.model('Pricing', PricingSchema);
