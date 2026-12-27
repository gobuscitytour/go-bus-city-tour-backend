// Image uploads to Cloudinary (signed REST upload, no SDK needed). The API secret never leaves the server.
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/http.js';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function sign(params) {
  const base = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(base + env.CLOUDINARY_API_SECRET).digest('hex');
}

/**
 * Upload one image and return { url, publicId, width, height, bytes, format }.
 * @param {Buffer|string} source  file bytes, or a public https URL for Cloudinary to fetch
 * @param {{ type?: string, publicId?: string }} [opts]  publicId: fixed name (re-uploading replaces it)
 */
export async function uploadImage(source, { type = 'image/jpeg', publicId } = {}) {
  if (!env.cloudinaryConfigured) {
    throw ApiError.unavailable('cloudinary_not_configured', 'Image upload is not set up yet: add the CLOUDINARY_ values in backend/.env');
  }
  const params = { folder: env.CLOUDINARY_FOLDER, timestamp: Math.floor(Date.now() / 1000) };
  if (publicId) Object.assign(params, { public_id: publicId, overwrite: 'true' });

  const form = new FormData();
  if (typeof source === 'string') form.set('file', source);
  else form.set('file', new Blob([source], { type }), 'upload');
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set('api_key', env.CLOUDINARY_API_KEY);
  form.set('signature', sign(params));

  let res;
  try {
    res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/upload`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new ApiError(502, 'cloudinary_error', 'Cloudinary could not be reached. Try again.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.secure_url) {
    throw new ApiError(502, 'cloudinary_error', `Cloudinary refused the upload: ${json?.error?.message || `HTTP ${res.status}`}`);
  }
  return { url: json.secure_url, publicId: json.public_id, width: json.width, height: json.height, bytes: json.bytes, format: json.format };
}
