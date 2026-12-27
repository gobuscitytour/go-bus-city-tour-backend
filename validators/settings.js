import { z } from 'zod';
import { text, stringList, email } from './common.js';

// PUT /admin/settings: every field optional, provided fields are merged into the singleton.
export const settingsSchema = z.object({
  siteName: text(120).optional(),
  brand: text(120).optional(),
  phone: text(40).optional(),
  phoneE164: z.union([z.literal(''), z.string().trim().regex(/^\+[1-9]\d{6,14}$/, 'Use E.164 format, e.g. +13125550123')]).optional(),
  whatsapp: text(40).optional(),
  email: z.union([z.literal(''), email()]).optional(),
  address: text(300).optional(),
  serviceArea: text(200).optional(),
  passengerRange: text(60).optional(),
  heroTitle: text(300).optional(),
  heroLead: text(600).optional(),
  serviceStrip: stringList(120).optional(),
  counties: stringList(80).optional(),
  pricingLead: text(600).optional(),
  pricingNotes: z.array(z.object({ title: text(120).optional(), text: text(1000).optional() })).max(12).optional(),
  social: z
    .object({
      instagram: text(500).optional(),
      facebook: text(500).optional(),
      tiktok: text(500).optional(),
      youtube: text(500).optional(),
      linkedin: text(500).optional(),
      x: text(500).optional(),
    })
    .optional(),
});
