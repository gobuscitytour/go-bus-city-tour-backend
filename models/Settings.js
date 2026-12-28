import mongoose from 'mongoose';
import { baseOptions, ImageSchema } from './shared.js';

// Singleton: always one document with key "site".
const s = { type: String, trim: true, default: '' };

// About section (home + /about page). These defaults show until the admin saves their own text.
const AboutSchema = new mongoose.Schema(
  {
    image: {
      type: ImageSchema,
      default: () => ({
        src: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=2400&q=85',
        alt: 'Aerial view of the Chicago skyline along Lake Michigan',
        focus: '50% 50%',
      }),
    },
    badgeTitle: { ...s, default: 'Chicago born,' },
    badgeEm: { ...s, default: 'Chicago driven' },
    badgeText: { ...s, default: "Drivers who know the city's streets" },
    eyebrow: { ...s, default: 'About Go Bus City Travel' },
    title: { ...s, default: 'A Chicago bus company,' },
    titleEm: { ...s, default: 'built on trust.' },
    // A blank line starts a new paragraph
    text: {
      ...s,
      default:
        'Go Bus City Travel provides charter and private bus service across Chicago, with professional drivers, clean vehicles and clear pricing. In April 2027 we launch the Chicago City Tour.\n\n[Add your story here: when you started, who you serve, and what makes you different.]',
    },
    points: {
      type: [new mongoose.Schema({ title: s, text: s }, { _id: false })],
      default: () => [
        { title: 'Professional drivers', text: 'Experienced, courteous and familiar with Chicago traffic, venues and airports.' },
        { title: 'Clean, modern vehicles', text: 'Spotless coaches and vans, prepared before every trip.' },
        { title: 'Clear pricing', text: 'One straightforward quote for your trip, with no surprise add-ons.' },
      ],
    },
  },
  { _id: false }
);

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
    about: { type: AboutSchema, default: () => ({}) },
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
