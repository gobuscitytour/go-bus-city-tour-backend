import { Agent } from '../models/index.js';
import { ok } from '../utils/http.js';
import { revalidate } from '../services/revalidate.js';

// GET /agent (public): only what the chat window shows. The persona stays private.
export async function getPublicAgent(_req, res) {
  const { title, status, active } = await Agent.getSingleton();
  ok(res, { title, status, active });
}

// GET /admin/agent
export async function getAgent(_req, res) {
  ok(res, await Agent.getSingleton());
}

// PUT /admin/agent
export async function updateAgent(req, res) {
  const doc = await Agent.findOneAndUpdate(
    { key: 'main' },
    { $set: req.body, $setOnInsert: { key: 'main' } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  revalidate(['agent']);
  ok(res, doc);
}
