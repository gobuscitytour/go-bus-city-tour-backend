// Finds US street addresses (homes included) with the free US Census geocoder. No key needed.
// Called through our API because the Census site does not allow direct calls from a browser.
const URL_BASE = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=';
// Chicagoland service area: west, south, east, north (same box as the location search in site.js)
export const BOX = [-88.71, 41.19, -87.52, 42.5];

const UNIT = /[,\s]+(?:(?:apt|apartment|unit|suite|ste|floor|fl)\b\.?\s*|#\s*)([a-z0-9-]{1,8})(?=\s*(?:,|$|\s+chicago\b))/i;

const nice = (s) =>
  s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_m, a, b) => a + b.toUpperCase()).replace(/\b(Ne|Nw|Se|Sw)\b/g, (x) => x.toUpperCase());

function toItem(m, unit) {
  const [street, city, state, zip] = m.matchedAddress.split(',').map((x) => x.trim());
  const { x: lon, y: lat } = m.coordinates;
  return { title: nice(street) + (unit ? ` ${unit}` : ''), city: nice(city), sub: `${nice(city)}, ${state} ${zip ?? ''}`.trim(), lat, lon };
}

async function lookup(address) {
  const res = await fetch(URL_BASE + encodeURIComponent(address), { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`geocoder HTTP ${res.status}`);
  return (await res.json()).result?.addressMatches ?? [];
}

export async function findAddresses(input) {
  const found = input.match(UNIT);
  const unit = found ? found[0].replace(/^[,\s]+/, '').replace(/\s+/g, ' ') : '';
  const q = (found ? input.replace(UNIT, '') : input).trim();
  if (!/^\d+[a-z]?\s+\S/i.test(q)) return []; // needs a house number

  // Complete addresses are looked up as typed; otherwise also try them in Chicago.
  const full = /\b(il|illinois)\b|\b\d{5}\b\s*$/i.test(q.replace(/^\d+/, ''));
  const tries = await Promise.allSettled((full ? [q] : [`${q}, Chicago, IL`, `${q}, IL`]).map(lookup));
  if (tries.every((t) => t.status === 'rejected')) throw tries[0].reason;

  const tail = q.toLowerCase();
  const typed = (it) => (it.city !== 'Chicago' && tail.endsWith(it.city.toLowerCase()) ? 1 : 0);
  const seen = new Set();
  return tries
    .flatMap((t) => (t.status === 'fulfilled' ? t.value : []))
    .filter(({ coordinates: c }) => c.x >= BOX[0] && c.x <= BOX[2] && c.y >= BOX[1] && c.y <= BOX[3])
    .filter((m) => !seen.has(m.matchedAddress) && seen.add(m.matchedAddress))
    .map((m) => toItem(m, unit))
    // The city the visitor typed comes first ("1600 Chicago Ave, Evanston"), otherwise Chicago.
    .sort((a, b) => typed(b) - typed(a))
    .slice(0, 5)
    .map(({ city, ...item }) => item);
}
