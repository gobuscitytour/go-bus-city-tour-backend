import { ApiError, created } from '../utils/http.js';
import { IMAGE_TYPES, uploadImage } from '../services/cloudinary.js';

// POST /admin/uploads  (body: the raw image file, Content-Type: image/*) -> { url, publicId, width, height, ... }
export async function uploadAdminImage(req, res) {
  const type = (req.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!IMAGE_TYPES.includes(type)) throw new ApiError(415, 'unsupported_image', 'Use a JPG, PNG, WebP, AVIF or GIF image');
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw ApiError.badRequest('The image file is empty');
  created(res, await uploadImage(req.body, { type }));
}
