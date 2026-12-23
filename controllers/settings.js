import { Settings } from '../models/index.js';
import { ok } from '../utils/http.js';
import { revalidate } from '../services/revalidate.js';

export async function getSettings(_req, res) {
  ok(res, await Settings.getSingleton());
}

// PUT /admin/settings: merge the provided fields into the singleton.
export async function updateSettings(req, res) {
  const set = {};
  for (const [k, v] of Object.entries(req.body)) {
    if (k === 'social' && v && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) set[`social.${sk}`] = sv;
    } else {
      set[k] = v;
    }
  }
  const doc = await Settings.findOneAndUpdate(
    { key: 'site' },
    { $set: set, $setOnInsert: { key: 'site' } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  // counties are served by GET /areas too.
  revalidate(set.counties !== undefined ? ['settings', 'areas'] : ['settings']);
  ok(res, doc);
}
