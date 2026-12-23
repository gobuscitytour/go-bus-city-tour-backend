import { z } from 'zod';
import { text, email } from './common.js';
import { ADMIN_ROLES } from '../models/AdminUser.js';

export const googleLoginSchema = z.object({ credential: z.string().min(20).max(5000) });
export const devLoginSchema = z.object({ email: email() });

export const userCreateSchema = z.object({
  email: email(),
  name: text(120).optional(),
  role: z.enum(ADMIN_ROLES).optional(),
  active: z.boolean().optional(),
});

export const userUpdateSchema = z
  .object({ name: text(120).optional(), role: z.enum(ADMIN_ROLES).optional(), active: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
