import { env } from '../config/env.js';
import { inBackground } from '../utils/background.js';

// Fire-and-forget: tell the Next.js frontend to drop cached data for these tags.
// POST {FRONTEND_REVALIDATE_URL}  header x-revalidate-secret  body { tags: [...] }
export function revalidate(tags) {
  const list = (Array.isArray(tags) ? tags : [tags]).filter(Boolean);
  if (!list.length || !env.FRONTEND_REVALIDATE_URL || !env.REVALIDATE_SECRET) return;

  const call = fetch(env.FRONTEND_REVALIDATE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-revalidate-secret': env.REVALIDATE_SECRET },
    body: JSON.stringify({ tags: list }),
    signal: AbortSignal.timeout(5000),
  })
    .then((res) => {
      if (!res.ok) console.warn(`[revalidate] ${list.join(',')} -> HTTP ${res.status}`);
    })
    .catch((err) => console.warn(`[revalidate] ${list.join(',')} failed: ${err.message}`));
  inBackground(call);
}
