// Quote -> Moovs request (API v0, beta). See .claude/skills/moovs-integration/reference.md in the repo root.
// Flow: find/create the booking contact by email, then POST /requests with stage "quote".
import { env } from '../config/env.js';
import { ApiError } from '../utils/http.js';

const SERVICE_TO_ORDER_TYPE = {
  weddings: 'wedding',
  'family reunions': 'family-reunion',
  'airport transfers': 'airport',
  corporate: 'corporate',
  'church groups': 'other',
  military: 'other',
  'school trips': 'field-trip',
  'sports teams': 'sporting-event',
  'group tours': 'group-tour',
  'artist & band': 'concert',
  'resort & casino': 'leisure',
  'clubs & organizations': 'other',
  conventions: 'corporate-event',
  other: 'other',
};

const TRIP_TYPE = { 'one-way': 'one_way', 'round-trip': 'round_trip', hourly: 'hourly' };
const DEFAULT_HOURS = 4; // used when the visitor picked "Not sure yet"

export function orderTypeFor(service, source) {
  const key = String(service || '').trim().toLowerCase();
  if (SERVICE_TO_ORDER_TYPE[key]) return SERVICE_TO_ORDER_TYPE[key];
  return source === 'hero' && !key ? 'point-to-point' : 'other';
}

export function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return { first_name: parts[0] || 'Guest', last_name: parts.slice(1).join(' ') || '-' };
}

// "(312) 555-0123" -> "+13125550123" (US default). Returns '' when unusable.
export function toE164(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return digits.length >= 8 ? `+${digits}` : '';
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return digits.length >= 8 ? `+${digits}` : '';
}

function parseHours(hours) {
  const n = Number.parseFloat(String(hours || ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Adds minutes to a Chicago wall-clock "YYYY-MM-DDTHH:MM:SS" without involving time zones.
function addMinutes(localDateTime, minutes) {
  const d = new Date(`${localDateTime}Z`);
  d.setUTCMinutes(d.getUTCMinutes() + minutes);
  return d.toISOString().slice(0, 19);
}

// Pure mapping, exported for testing. `contactId` is the Moovs booking contact id.
export function buildRequestBody(q, contactId) {
  const start = `${q.date}T${q.time}:00`;
  const noteParts = [];
  if (q.stops) noteParts.push(`Stops: ${q.stops}`);
  if (q.notes) noteParts.push(`Special request: ${q.notes}`);

  const trip = {
    trip_type: TRIP_TYPE[q.tripType],
    passenger_count: q.passengers,
    external_reference_number: `gobus-web-${String(q._id || '').slice(-8)}`.replace(/-$/, ''),
  };

  if (q.tripType === 'hourly') {
    const h = parseHours(q.hours);
    noteParts.unshift(`Hours: ${h ?? 'not sure yet'}`);
    const end = addMinutes(start, Math.round((h ?? DEFAULT_HOURS) * 60));
    const last = q.drop || q.pickup;
    trip.stops = [
      { address: q.pickup, date_time: start },
      { address: last, date_time: end },
    ];
  } else {
    trip.stops = [{ address: q.pickup, date_time: start }, { address: q.drop }];
    if (q.tripType === 'round-trip') {
      trip.return_trip = {
        stops: [{ address: q.drop, date_time: `${q.returnDate}T${q.returnTime}:00` }, { address: q.pickup }],
      };
    }
  }

  if (noteParts.length) trip.trip_note = noteParts.join('\n').slice(0, 3000);

  return {
    booking_contact_id: contactId,
    order_type: orderTypeFor(q.service, q.source),
    stage: 'quote',
    trips: [trip],
  };
}

async function moovsFetch(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${env.MOOVS_API_BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${env.MOOVS_API_TOKEN}`, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new ApiError(502, 'moovs_error', json.message || `Moovs responded ${res.status}`, {
      status: res.status,
      moovsCode: json.code,
      param: json.param,
      requestId: json.request_id || res.headers.get('x-request-id'),
    });
    err.moovsStatus = res.status;
    throw err;
  }
  return json;
}

const listOf = (json) => (Array.isArray(json) ? json : json.data || json.contacts || []);

async function findContactByEmail(email) {
  const json = await moovsFetch(`/contacts?search=${encodeURIComponent(email)}`);
  return listOf(json).find((c) => String(c.email || '').toLowerCase() === email.toLowerCase()) || null;
}

async function findOrCreateContact(q) {
  const existing = await findContactByEmail(q.email);
  if (existing) return existing.id;

  const mobile = toE164(q.phone);
  if (!mobile) throw new ApiError(422, 'moovs_phone_required', 'Moovs needs a mobile phone number for a new contact. Add the phone to this quote first.');

  try {
    const created = await moovsFetch('/contacts', {
      method: 'POST',
      body: { ...splitName(q.name), email: q.email, mobile_phone: mobile, company_id: null },
    });
    return created.id;
  } catch (err) {
    if (err.moovsStatus === 409) {
      const again = await findContactByEmail(q.email);
      if (again) return again.id;
    }
    throw err;
  }
}

// Creates the Moovs quote. Returns { requestId, orderNumber, customerUrl }.
export async function pushQuoteToMoovs(quote) {
  if (!env.moovsConfigured) {
    throw new ApiError(503, 'moovs_not_configured', 'Moovs is not configured: set MOOVS_API_TOKEN in backend/.env');
  }
  const contactId = await findOrCreateContact(quote);
  const request = await moovsFetch('/requests', { method: 'POST', body: buildRequestBody(quote, contactId) });
  return { requestId: request.id, orderNumber: String(request.order_number ?? ''), customerUrl: request.customer_url || '' };
}
