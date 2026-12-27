// zod schemas for the content resources: `create` (required fields enforced) and `update` (partial).
// No zod defaults here on purpose: Mongoose applies defaults on create, and PATCH must not reset fields.
import { z } from 'zod';
import { text, reqText, slug, order, bool, image, seo, stringList } from './common.js';

const service = z.object({
  slug,
  title: reqText(200),
  serviceName: reqText(120),
  summary: text(1000).optional(),
  tagline: z.object({ highlight: text(120).optional(), rest: text(200).optional(), em: text(200).optional() }).optional(),
  image: image.optional(),
  menu: z.object({ show: bool.optional(), label: text(80).optional(), note: text(120).optional() }).optional(),
  featured: bool.optional(),
  order: order.optional(),
  published: bool.optional(),
  seo: seo.optional(),
});

const tripOption = z.object({
  key: z.enum(['one-way', 'round-trip', 'hourly']),
  title: reqText(120),
  description: text(1000).optional(),
  badge: z.object({ symbol: text(10).optional(), label: text(60).optional() }).optional(),
  bestFor: stringList(80).optional(),
  quoteValue: text(60).optional(),
  image: image.optional(),
  order: order.optional(),
  published: bool.optional(),
});

const faq = z.object({
  question: reqText(400),
  answer: reqText(4000),
  category: text(60).toLowerCase().optional(),
  order: order.optional(),
  published: bool.optional(),
});

const area = z.object({
  slug,
  title: reqText(120),
  titleEm: text(120).optional(),
  description: text(1000).optional(),
  label: text(120).optional(),
  image: text(1000).optional(),
  places: z.array(z.object({ name: reqText(200), dropValue: text(300).optional() })).max(100).optional(),
  order: order.optional(),
  published: bool.optional(),
});

const review = z.object({
  quoteHtml: reqText(2000),
  author: reqText(120),
  context: text(200).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  image: z.object({ src: text(1000).optional(), alt: text(300).optional() }).optional(),
  order: order.optional(),
  published: bool.optional(),
});

const post = z.object({
  slug,
  title: reqText(200),
  h1: text(300).optional(),
  seo: text(200).optional(),
  desc: text(400).optional(),
  cat: text(80).optional(),
  mins: z.coerce.number().int().min(0).max(240).optional(),
  img: text(1000).optional(),
  alt: text(300).optional(),
  excerpt: text(1000).optional(),
  tagline: z.object({ highlight: text(120).optional(), rest: text(200).optional(), em: text(200).optional() }).optional(),
  kw: stringList(120).optional(),
  body: z.string().max(200_000).optional(),
  publishedAt: z.coerce.date().optional(),
  published: bool.optional(),
  order: order.optional(),
});

const pricing = z.object({
  name: reqText(120),
  seats: text(40).optional(),
  description: text(1000).optional(),
  rates: z.array(z.object({ label: reqText(80), price: reqText(80) })).max(12).optional(),
  order: order.optional(),
  published: bool.optional(),
});

const pair = (schema) => ({ create: schema, update: schema.partial() });

export const contentSchemas = {
  services: pair(service),
  'trip-options': pair(tripOption),
  faqs: pair(faq),
  areas: pair(area),
  reviews: pair(review),
  posts: pair(post),
  pricing: pair(pricing),
};
