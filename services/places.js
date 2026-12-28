// Google Places Autocomplete (New): addresses, homes, businesses, streets and ZIP codes.
// Used when GOOGLE_MAPS_API_KEY is set. The key stays on the server.
// Results are only passed on, never stored, and carry no coordinates (Google's terms).
import { env } from '../config/env.js';
import { BOX } from './geocode.js';

export async function suggestPlaces(input) {
  const [west, south, east, north] = BOX;
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': env.GOOGLE_MAPS_API_KEY,
      'x-goog-fieldmask': 'suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text',
    },
    body: JSON.stringify({
      input,
      languageCode: 'en',
      includedRegionCodes: ['us'],
      locationRestriction: { rectangle: { low: { latitude: south, longitude: west }, high: { latitude: north, longitude: east } } },
    }),
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({}));
    throw new Error(`Google Places HTTP ${res.status} ${error?.status ?? ''} ${error?.message ?? ''}`.trim());
  }
  const { suggestions = [] } = await res.json();
  return suggestions
    .map(({ placePrediction: p }) => ({
      title: p?.structuredFormat?.mainText?.text ?? '',
      sub: (p?.structuredFormat?.secondaryText?.text ?? '').replace(/,?\s*USA$/, ''),
    }))
    .filter((x) => x.title);
}
