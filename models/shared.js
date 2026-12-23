import mongoose from 'mongoose';

export const ImageSchema = new mongoose.Schema(
  { src: { type: String, trim: true, default: '' }, alt: { type: String, trim: true, default: '' }, focus: { type: String, trim: true, default: '' } },
  { _id: false }
);

export const SeoSchema = new mongoose.Schema(
  { title: { type: String, trim: true, default: '' }, description: { type: String, trim: true, default: '' } },
  { _id: false }
);

// Shared toJSON: expose `id`, drop `__v`.
export const baseOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret) => {
      ret.id = String(ret._id);
      return ret;
    },
  },
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
