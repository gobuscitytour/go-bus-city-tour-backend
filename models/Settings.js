import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

// Singleton: always one document with key "site".
const s = { type: String, trim: true, default: '' };

const SettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'site', unique: true, immutable: true },
    siteName: s,
    brand: s,
    phone: s,
    phoneE164: s,
    whatsapp: s,
    email: s,
    address: s,
    serviceArea: s,
    passengerRange: s,
    heroTitle: s,
    heroLead: s,
    serviceStrip: { type: [String], default: [] },
    counties: { type: [String], default: [] },
    // Text on the /pricing page (the prices themselves are the Pricing collection)
    pricingLead: s,
    pricingNotes: { type: [new mongoose.Schema({ title: s, text: s }, { _id: false })], default: [] },
    social: { instagram: s, facebook: s, tiktok: s, youtube: s, linkedin: s, x: s },
  },
  {
    ...baseOptions,
    toJSON: {
      ...baseOptions.toJSON,
      transform: (doc, ret) => {
        baseOptions.toJSON.transform(doc, ret);
        delete ret.key;
        return ret;
      },
    },
  }
);

SettingsSchema.statics.getSingleton = async function getSingleton() {
  return this.findOneAndUpdate({ key: 'site' }, { $setOnInsert: { key: 'site' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
};

export const Settings = mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);
