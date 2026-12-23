import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

export const ADMIN_ROLES = ['owner', 'editor'];

const AdminUserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true, default: '' },
    picture: { type: String, trim: true, default: '' },
    googleId: { type: String, trim: true, default: '' },
    role: { type: String, enum: ADMIN_ROLES, default: 'editor' },
    active: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  baseOptions
);

AdminUserSchema.index({ active: 1 });

export const AdminUser = mongoose.models.AdminUser || mongoose.model('AdminUser', AdminUserSchema);
