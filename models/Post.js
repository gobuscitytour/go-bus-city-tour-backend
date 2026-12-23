import mongoose from 'mongoose';
import { baseOptions, SLUG_RE } from './shared.js';

const PostSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: SLUG_RE },
    title: { type: String, required: true, trim: true },
    h1: { type: String, trim: true, default: '' }, // may contain <em>
    seo: { type: String, trim: true, default: '' }, // SEO <title>
    desc: { type: String, trim: true, default: '' }, // meta description
    cat: { type: String, trim: true, default: '' },
    mins: { type: Number, min: 0, default: 5 },
    img: { type: String, trim: true, default: '' }, // Unsplash photo id or URL
    alt: { type: String, trim: true, default: '' },
    excerpt: { type: String, trim: true, default: '' },
    tagline: { highlight: { type: String, trim: true, default: '' }, rest: { type: String, trim: true, default: '' }, em: { type: String, trim: true, default: '' } }, // blog card notch text
    kw: { type: [String], default: [] },
    body: { type: String, default: '' }, // HTML
    publishedAt: { type: Date, default: () => new Date() },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 }, // only used by the shared admin reorder endpoint
  },
  baseOptions
);

PostSchema.index({ published: 1, publishedAt: -1 });

export const Post = mongoose.models.Post || mongoose.model('Post', PostSchema);
