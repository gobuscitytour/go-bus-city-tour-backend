// npm run images: copy every content image in MongoDB to Cloudinary and save the new link in the database.
// Safe to re-run: images already on Cloudinary are skipped, and a failed image keeps its old link.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Service, TripOption, Area, Review, Post } from '../models/index.js';
import { uploadImage } from '../services/cloudinary.js';
import { revalidate } from '../services/revalidate.js';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'public');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };

const TARGETS = [
  { Model: Service, tag: 'services', field: 'image.src', name: (d) => d.slug },
  { Model: TripOption, tag: 'trip-options', field: 'image.src', name: (d) => d.key },
  { Model: Area, tag: 'areas', field: 'image', name: (d) => d.slug },
  { Model: Review, tag: 'reviews', field: 'image.src', name: (d) => String(d._id) },
  { Model: Post, tag: 'posts', field: 'img', name: (d) => d.slug },
];

async function sourceOf(src) {
  if (src.startsWith('photo-')) return { source: `https://images.unsplash.com/${src}?auto=format&fit=crop&q=85&w=2400` };
  if (/^https:\/\//.test(src)) {
    const u = new URL(src);
    if (u.hostname === 'images.unsplash.com') u.searchParams.set('w', '2400');
    return { source: u.toString() };
  }
  const file = path.resolve(publicDir, src.replace(/^\/+/, ''));
  const type = MIME[path.extname(file).toLowerCase()];
  if (!file.startsWith(publicDir + path.sep) || !type) throw new Error(`cannot read "${src}"`);
  return { source: await fs.readFile(file), type };
}

async function main() {
  if (!env.cloudinaryConfigured) throw new Error('fill in the CLOUDINARY_ values in backend/.env first');
  if (!env.dbConfigured) throw new Error('MONGODB_URI is empty in backend/.env');
  await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB || undefined, serverSelectionTimeoutMS: 15000 });
  let failed = 0;
  const changed = new Set();
  for (const { Model, tag, field, name } of TARGETS) {
    for (const doc of await Model.find()) {
      const src = doc.get(field);
      if (!src || src.includes('res.cloudinary.com/')) continue;
      try {
        const { source, type } = await sourceOf(src);
        const { url } = await uploadImage(source, { type, publicId: `${tag}-${name(doc)}` });
        await Model.updateOne({ _id: doc._id, [field]: src }, { $set: { [field]: url } });
        changed.add(tag);
        console.log(`  ok      ${tag}/${name(doc)}`);
      } catch (err) {
        failed += 1;
        console.error(`  FAILED  ${tag}/${name(doc)}: ${err.message}`);
      }
    }
  }
  await mongoose.disconnect();
  revalidate([...changed]);
  console.log(failed ? `[images] finished with ${failed} failed; run it again to retry those` : '[images] done');
  process.exitCode = failed ? 1 : 0;
}

main().catch(async (err) => {
  console.error('[images]', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
