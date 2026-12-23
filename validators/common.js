import { z } from 'zod';

export const text = (max = 500) => z.string().trim().max(max);
export const reqText = (max = 500) => z.string().trim().min(1, 'Required').max(max);
export const slug = z.string().trim().toLowerCase().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
export const order = z.coerce.number().int().min(0).max(100000);
export const bool = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);
export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
export const stringList = (max = 200) =>
  z.union([z.array(text(max)), z.string().transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))]);

export const image = z.object({ src: text(1000).optional(), alt: text(300).optional(), focus: text(40).optional() });
export const seo = z.object({ title: text(200).optional(), description: text(400).optional() });

// Admin list query: ?q=&page=&limit=&published=
export const listQuery = z.object({
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  published: bool.optional(),
});

export const reorderBody = z.object({ ids: z.array(objectId).min(1).max(1000) });
export const idParams = z.object({ id: objectId });

// Trim + lowercase first, then check the format (so " Jo@Example.com " is accepted).
export const email = (message = 'Enter a valid email') => z.string().trim().toLowerCase().pipe(z.email(message));
