// Content resources: admin CRUD config + public read handlers.
import { Service, TripOption, Faq, Area, Review, Post, Pricing, Settings } from '../models/index.js';
import { createCrud } from './crud.js';
import { ApiError, ok, pagination } from '../utils/http.js';

export const resources = {
  services: createCrud({ Model: Service, tag: 'services', searchFields: ['title', 'serviceName', 'slug', 'summary'] }),
  'trip-options': createCrud({ Model: TripOption, tag: 'trip-options', searchFields: ['title', 'key', 'description'] }),
  faqs: createCrud({ Model: Faq, tag: 'faqs', searchFields: ['question', 'answer', 'category'] }),
  areas: createCrud({ Model: Area, tag: 'areas', searchFields: ['title', 'slug', 'label', 'description', 'places.name'] }),
  reviews: createCrud({ Model: Review, tag: 'reviews', searchFields: ['author', 'context', 'quoteHtml'] }),
  pricing: createCrud({ Model: Pricing, tag: 'pricing', searchFields: ['name', 'seats', 'description'] }),
  posts: createCrud({
    Model: Post,
    tag: 'posts',
    searchFields: ['title', 'slug', 'cat', 'excerpt', 'kw'],
    adminSort: { publishedAt: -1, createdAt: -1 },
  }),
};

export const RESOURCE_NAMES = Object.keys(resources);

const PUBLIC = { published: true };
const ORDER = { order: 1, createdAt: 1 };

// ----- public handlers -----

export async function listServices(req, res) {
  const filter = { ...PUBLIC };
  if (req.query.featured === 'true') filter.featured = true;
  const items = await Service.find(filter).sort(ORDER);
  ok(res, items);
}

export async function getService(req, res) {
  const item = await Service.findOne({ slug: String(req.params.slug).toLowerCase(), ...PUBLIC });
  if (!item) throw ApiError.notFound('Service not found');
  ok(res, item);
}

export async function listTripOptions(_req, res) {
  ok(res, await TripOption.find(PUBLIC).sort(ORDER));
}

export async function listFaqs(req, res) {
  const filter = { ...PUBLIC };
  if (typeof req.query.category === 'string' && req.query.category) filter.category = req.query.category.toLowerCase();
  ok(res, await Faq.find(filter).sort(ORDER));
}

export async function listAreas(_req, res) {
  const [areas, settings] = await Promise.all([Area.find(PUBLIC).sort(ORDER), Settings.findOne({ key: 'site' }).select('counties').lean()]);
  ok(res, { areas, counties: settings?.counties ?? [] });
}

export async function listReviews(_req, res) {
  ok(res, await Review.find(PUBLIC).sort(ORDER));
}

export async function listPricing(_req, res) {
  ok(res, await Pricing.find(PUBLIC).sort(ORDER));
}

export async function listPosts(req, res) {
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 20, maxLimit: 100 });
  const [items, total] = await Promise.all([
    Post.find(PUBLIC).select('-body').sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit),
    Post.countDocuments(PUBLIC),
  ]);
  ok(res, items, { page, limit, total });
}

export async function getPost(req, res) {
  const item = await Post.findOne({ slug: String(req.params.slug).toLowerCase(), ...PUBLIC });
  if (!item) throw ApiError.notFound('Post not found');
  ok(res, item);
}
