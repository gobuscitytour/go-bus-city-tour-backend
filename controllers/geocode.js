import { env } from '../config/env.js';
import { findAddresses } from '../services/geocode.js';
import { suggestPlaces } from '../services/places.js';
import { ApiError, ok } from '../utils/http.js';

// POST /geocode { q }: suggestions for what a visitor typed. POST keeps home addresses out of the request logs.
// meta.source "google": show these alone, with the "Google Maps" credit. "census": street addresses only.
export async function geocode(req, res) {
  const { q } = req.body;
  if (env.GOOGLE_MAPS_API_KEY) {
    try {
      return ok(res, await suggestPlaces(q), { source: 'google' });
    } catch (err) {
      console.warn('[geocode] using the free search instead:', err.message);
    }
  }
  try {
    return ok(res, await findAddresses(q), { source: 'census' });
  } catch (err) {
    console.warn('[geocode]', err.message);
    throw ApiError.unavailable('geocode_unavailable', 'Address search is not available right now');
  }
}
