import { AdminUser } from '../models/index.js';
import { ApiError, ok, created, pagination } from '../utils/http.js';

// Owner-only admin user management.

export async function listUsers(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const [items, total] = await Promise.all([
    AdminUser.find().sort({ createdAt: 1 }).skip(skip).limit(limit),
    AdminUser.estimatedDocumentCount(),
  ]);
  ok(res, items, { page, limit, total });
}

export async function getUser(req, res) {
  const user = await AdminUser.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  ok(res, user);
}

export async function createUser(req, res) {
  const user = await AdminUser.create(req.body);
  created(res, user);
}

async function assertNotLastOwner(user, change) {
  const losesOwner = user.role === 'owner' && ((change.role && change.role !== 'owner') || change.active === false || change.delete);
  if (!losesOwner) return;
  const owners = await AdminUser.countDocuments({ role: 'owner', active: true, _id: { $ne: user._id } });
  if (owners === 0) throw ApiError.badRequest('There must be at least one active owner');
}

export async function updateUser(req, res) {
  const user = await AdminUser.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  await assertNotLastOwner(user, req.body);
  user.set(req.body);
  await user.save();
  ok(res, user);
}

export async function deleteUser(req, res) {
  const user = await AdminUser.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (String(user._id) === String(req.user._id)) throw ApiError.badRequest('You cannot delete your own account');
  await assertNotLastOwner(user, { delete: true });
  await user.deleteOne();
  ok(res, { id: String(user._id), deleted: true });
}
