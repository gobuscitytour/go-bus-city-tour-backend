// npm run seed            load data/seed/*.json into collections that are still EMPTY (admin edits are never touched)
// npm run seed -- --force  overwrite: put the original text back over existing items, matched by slug/key
// npm run seed -- --fresh  wipe the content collections first (quotes, messages and users are never wiped)
//
// Emails in ADMIN_EMAILS are also created as active owners if missing.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Service, TripOption, Faq, Area, Review, Post, Pricing, Settings, AdminUser } from '../models/index.js';
import { contentSchemas } from '../validators/content.js';
import { settingsSchema } from '../validators/settings.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'seed');
const fresh = process.argv.includes('--fresh');

const force = fresh || process.argv.includes('--force');

const readJson = async (file) => JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));

function parseAll(name, items) {
  return items.map((item, i) => {
    const r = contentSchemas[name].create.safeParse(item);
    if (!r.success) {
      const msg = r.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ');
      throw new Error(`${name}[${i}] is invalid: ${msg}`);
    }
    return r.data;
  });
}

async function upsertMany(Model, name, items, keyOf) {
  if (!force && (await Model.exists({}))) {
    console.log(`  ${name.padEnd(13)} already has content, left as it is`);
    return;
  }
  const docs = parseAll(name, items);
  const ops = docs.map((doc) => ({ updateOne: { filter: keyOf(doc), update: { $set: doc }, upsert: true } }));
  const res = ops.length ? await Model.bulkWrite(ops, { ordered: true }) : { upsertedCount: 0, modifiedCount: 0 };
  console.log(`  ${name.padEnd(13)} ${docs.length} in file, ${res.upsertedCount} inserted, ${res.modifiedCount} updated`);
}

async function main() {
  if (!env.MONGODB_URI) {
    console.error('[seed] MONGODB_URI is empty. Set it in backend/.env first.');
    process.exit(1);
  }
  await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB || undefined, serverSelectionTimeoutMS: 15000 });
  console.log(`[seed] connected to ${mongoose.connection.name}`);

  const content = [Service, TripOption, Faq, Area, Review, Post, Pricing, Settings];
  if (fresh) {
    console.log('[seed] --fresh: wiping content collections');
    await Promise.all(content.map((M) => M.deleteMany({})));
  }
  await Promise.all([...content, AdminUser].map((M) => M.createIndexes()));

  const [services, tripOptions, faqs, areasFile, reviews, posts, pricing, settings] = await Promise.all(
    ['services.json', 'trip-options.json', 'faqs.json', 'areas.json', 'reviews.json', 'posts.json', 'pricing.json', 'settings.json'].map(readJson)
  );

  await upsertMany(Service, 'services', services, (d) => ({ slug: d.slug }));
  await upsertMany(TripOption, 'trip-options', tripOptions, (d) => ({ key: d.key }));
  await upsertMany(Faq, 'faqs', faqs, (d) => ({ question: d.question }));
  await upsertMany(Area, 'areas', areasFile.areas || [], (d) => ({ slug: d.slug }));
  await upsertMany(Review, 'reviews', reviews, (d) => ({ quoteHtml: d.quoteHtml }));
  await upsertMany(Post, 'posts', posts, (d) => ({ slug: d.slug }));
  await upsertMany(Pricing, 'pricing', pricing, (d) => ({ name: d.name }));

  const s = settingsSchema.parse({ ...settings, counties: areasFile.counties || [] });
  const hasSettings = await Settings.exists({ key: 'site', siteName: { $nin: ['', null] } });
  if (force || !hasSettings) {
    await Settings.updateOne({ key: 'site' }, { $set: s, $setOnInsert: { key: 'site' } }, { upsert: true });
    console.log('  settings      saved (incl. counties)');
  } else {
    console.log('  settings      already has content, left as it is');
    // Databases filled before the pricing page existed: add its text once.
    const r = await Settings.updateOne({ key: 'site', pricingLead: { $exists: false } }, { $set: { pricingLead: s.pricingLead, pricingNotes: s.pricingNotes } });
    if (r.modifiedCount) console.log('  settings      pricing page text added');
  }

  for (const email of env.ADMIN_EMAILS) {
    const r = await AdminUser.updateOne({ email }, { $setOnInsert: { email, role: 'owner', active: true } }, { upsert: true });
    if (r.upsertedCount) console.log(`  admin user    ${email} created as owner`);
  }

  await mongoose.disconnect();
  console.log('[seed] done');
}

main().catch(async (err) => {
  console.error('[seed] failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
