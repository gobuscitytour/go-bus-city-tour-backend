import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

function getTransport() {
  if (!env.mailConfigured) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

const from = () => env.MAIL_FROM || env.SMTP_USER;

// Sends one email; never throws (form submissions must not fail because of email).
export async function sendMail({ to, subject, html, text, replyTo }) {
  const t = getTransport();
  if (!t) {
    console.warn(`[mailer] SMTP not configured, skipped email "${subject}" to ${to || '(none)'}`);
    return { skipped: true };
  }
  if (!to) return { skipped: true };
  try {
    const info = await t.sendMail({ from: from(), to, subject, html, text, replyTo });
    return { messageId: info.messageId };
  } catch (err) {
    console.error(`[mailer] failed to send "${subject}" to ${to}: ${err.message}`);
    return { error: err.message };
  }
}

// ---------- templates ----------

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const TRIP_LABEL = { 'one-way': 'One way', 'round-trip': 'Round trip', hourly: 'Hourly' };

function layout(title, inner) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0b1020;color:#fff;padding:20px 28px;font-size:18px;font-weight:bold">GoBus Chicago</td></tr>
<tr><td style="padding:28px"><h1 style="margin:0 0 16px;font-size:20px">${esc(title)}</h1>${inner}</td></tr>
<tr><td style="padding:16px 28px;font-size:12px;color:#71717a;border-top:1px solid #e4e4e7">This email was sent by GoBus Chicago.</td></tr>
</table></td></tr></table></body></html>`;
}

function rowsHtml(rows) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:14px">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#71717a;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v)}</td></tr>`
    )
    .join('')}</table>`;
}

const rowsText = (rows) => rows.map(([k, v]) => `${k}: ${v}`).join('\n');

function quoteRows(q) {
  const rows = [
    ['Trip', TRIP_LABEL[q.tripType] || q.tripType],
    ['Pickup', q.pickup],
    ['Drop-off', q.drop],
    ['Date', q.date],
    ['Time', q.time],
    ['Return', q.returnDate ? `${q.returnDate} ${q.returnTime || ''}`.trim() : ''],
    ['Hours', q.hours],
    ['Stops', q.stops],
    ['Passengers', q.passengers],
    ['Service', q.service],
    ['Special request', q.notes],
  ];
  return rows.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
}

export function quoteAdminEmail(q, adminUrl) {
  const rows = [['Name', q.name], ['Email', q.email], ['Phone', q.phone || '-'], ...quoteRows(q), ['Source', q.source]];
  const subject = `New quote request: ${TRIP_LABEL[q.tripType] || q.tripType}, ${q.passengers} pax, ${q.date}`;
  const link = adminUrl ? `<p style="margin-top:20px"><a href="${esc(adminUrl)}">Open in admin</a></p>` : '';
  return {
    subject,
    html: layout('New quote request', rowsHtml(rows) + link),
    text: `New quote request\n\n${rowsText(rows)}${adminUrl ? `\n\nOpen in admin: ${adminUrl}` : ''}`,
  };
}

export function quoteCustomerEmail(q) {
  const first = String(q.name || '').split(' ')[0] || 'there';
  const rows = quoteRows(q);
  const intro = `Hi ${first}, thanks for your quote request. We have your trip details and will reply with a clear, all-in price and availability shortly.`;
  return {
    subject: 'We received your charter bus quote request',
    html: layout('Thanks, we have your request', `<p style="font-size:15px;line-height:1.5">${esc(intro)}</p>${rowsHtml(rows)}<p style="font-size:14px;color:#52525b;margin-top:20px">Reply to this email if anything changes.</p>`),
    text: `${intro}\n\n${rowsText(rows)}\n\nReply to this email if anything changes.`,
  };
}

export function messageAdminEmail(m, adminUrl) {
  const rows = [['Name', m.name], ['Email', m.email], ['Phone', m.phone || '-'], ['Subject', m.subject || '-'], ['Message', m.message]];
  const link = adminUrl ? `<p style="margin-top:20px"><a href="${esc(adminUrl)}">Open in admin</a></p>` : '';
  return {
    subject: `New contact message${m.subject ? `: ${m.subject}` : ''} from ${m.name}`,
    html: layout('New contact message', rowsHtml(rows) + link),
    text: `New contact message\n\n${rowsText(rows)}${adminUrl ? `\n\nOpen in admin: ${adminUrl}` : ''}`,
  };
}

export function messageCustomerEmail(m) {
  const first = String(m.name || '').split(' ')[0] || 'there';
  const intro = `Hi ${first}, thanks for getting in touch. We received your message and will reply soon.`;
  const rows = [['Subject', m.subject || '-'], ['Message', m.message]];
  return {
    subject: 'We received your message',
    html: layout('Thanks for your message', `<p style="font-size:15px;line-height:1.5">${esc(intro)}</p>${rowsHtml(rows)}`),
    text: `${intro}\n\n${rowsText(rows)}`,
  };
}

// Admin notification + customer confirmation, in parallel, never throwing.
export async function notifyQuote(quote, adminUrl) {
  const a = quoteAdminEmail(quote, adminUrl);
  const c = quoteCustomerEmail(quote);
  await Promise.allSettled([
    sendMail({ to: env.ADMIN_NOTIFY_EMAIL, replyTo: quote.email, ...a }),
    sendMail({ to: quote.email, replyTo: env.ADMIN_NOTIFY_EMAIL || undefined, ...c }),
  ]);
}

export async function notifyMessage(message, adminUrl) {
  const a = messageAdminEmail(message, adminUrl);
  const c = messageCustomerEmail(message);
  await Promise.allSettled([
    sendMail({ to: env.ADMIN_NOTIFY_EMAIL, replyTo: message.email, ...a }),
    sendMail({ to: message.email, replyTo: env.ADMIN_NOTIFY_EMAIL || undefined, ...c }),
  ]);
}

export async function verifyMailer() {
  const t = getTransport();
  if (!t) return false;
  try {
    await t.verify();
    return true;
  } catch (err) {
    console.warn(`[mailer] SMTP verify failed: ${err.message}`);
    return false;
  }
}
