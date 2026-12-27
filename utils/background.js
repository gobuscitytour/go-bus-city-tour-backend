// Work that finishes after the response (emails, website refresh). A normal server just lets it run;
// Vercel pauses the function once the response is sent, so there it must be told to wait.
import { waitUntil } from '@vercel/functions';

export function inBackground(promise) {
  if (process.env.VERCEL) waitUntil(promise);
}
