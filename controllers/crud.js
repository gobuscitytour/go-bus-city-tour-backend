// Generic CRUD controller used by the six content resources
// (services, trip-options, faqs, areas, reviews, posts).
import mongoose from 'mongoose';
import { ApiError, ok, created, escapeRegex, pagination } from '../utils/http.js';
import { revalidate } from '../services/revalidate.js';

/**
 * @param {object} cfg
 * @param {mongoose.Model} cfg.Model
 * @param {string} cfg.tag            cache tag / resource name, e.g. "services"
 * @param {string[]} cfg.searchFields fields matched by ?q=
 * @param {object} [cfg.adminSort]    sort for admin lists
 * @param {string[]} [cfg.extraTags]  other tags to revalidate on change
 */
export function createCrud({ Model, tag, searchFields, adminSort = { order: 1, createdAt: 1 }, extraTags = [] }) {
  const notFound = () => ApiError.notFound(`${tag} item not found`);
  const touch = () => revalidate([tag, ...extraTags]);

  return {
    // GET /admin/:resource?q=&page=&limit=&published=
    async list(req, res) {
      const query = req.validatedQuery || {};
      const { page, limit, skip } = pagination(query);
      const filter = {};
      if (query.q) {
        const rx = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = searchFields.map((f) => ({ [f]: rx }));
      }
      if (query.published !== undefined) filter.published = query.published;
      const [items, total] = await Promise.all([
        Model.find(filter).sort(adminSort).skip(skip).limit(limit),
        Model.countDocuments(filter),
      ]);
      ok(res, items, { page, limit, total });
    },

    async get(req, res) {
      const item = await Model.findById(req.params.id);
      if (!item) throw notFound();
      ok(res, item);
    },

    async create(req, res) {
      const body = { ...req.body };
      if (body.order === undefined && Model.schema.path('order')) {
        const last = await Model.findOne().sort({ order: -1 }).select('order').lean();
        body.order = (last?.order ?? 0) + 1;
      }
      const item = await Model.create(body);
      touch();
      created(res, item);
    },

    async update(req, res) {
      const item = await Model.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
      if (!item) throw notFound();
      touch();
      ok(res, item);
    },

    async remove(req, res) {
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) throw notFound();
      touch();
      ok(res, { id: String(item._id), deleted: true });
    },

    // PATCH /admin/:resource/reorder  { ids: [...] } -> order = index + 1
    async reorder(req, res) {
      const ids = req.body.ids;
      const unique = new Set(ids);
      if (unique.size !== ids.length) throw ApiError.badRequest('ids contains duplicates');
      const ops = ids.map((id, i) => ({
        updateOne: { filter: { _id: new mongoose.Types.ObjectId(id) }, update: { $set: { order: i + 1 } } },
      }));
      const result = await Model.bulkWrite(ops, { ordered: false });
      touch();
      ok(res, { matched: result.matchedCount, modified: result.modifiedCount });
    },
  };
}
