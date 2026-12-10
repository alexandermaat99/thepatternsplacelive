import { createHmac, timingSafeEqual } from 'crypto';
import { BRAND } from '@/lib/brand-colors';
import { COMPANY_INFO } from '@/lib/company-info';
import { escapeHtml } from '@/lib/email-format';

/**
 * Emails to buyers and designers that aren't receipts: review requests,
 * "updated version" notices and "you got a review". Written as short personal
 * notes (see docs/STYLE_GUIDE.md → Emails). Sent from hello@ with replies to
 * the support inbox.
 */

const SITE = COMPANY_INFO.urls.website;
const LOGO = `${SITE}/icons/apple-touch-icon.png`;
const INK = BRAND.ink;
export const NOTE_FROM = `${COMPANY_INFO.name} <hello@thepatternsplace.com>`;
export const NOTE_REPLY_TO = COMPANY_INFO.email.support;

// ---- Unsubscribe links (review and update emails only; receipts always send) ----

function linkSecret() {
  const secret = process.env.EMAIL_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error('No secret for email links');
  return secret;
}

export function unsubscribeToken(email: string) {
  return createHmac('sha256', linkSecret()).update(`unsubscribe:${email.trim().toLowerCase()}`).digest('hex').slice(0, 32);
}

export function verifyUnsubscribeToken(email: string, token: string) {
  const expected = Buffer.from(unsubscribeToken(email));
  const given = Buffer.from(String(token));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function unsubscribeUrl(email: string) {
  const e = email.trim().toLowerCase();
  return `${SITE}/email/unsubscribe?e=${encodeURIComponent(e)}&t=${unsubscribeToken(e)}`;
}

// ---- Layout ----

const p = 'margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #333;';
const a = `color: ${INK}; text-decoration: underline;`;

function wrap(bodyHtml: string, preview: string, footerHtml: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 0; background: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${escapeHtml(preview)}</div>
  <div style="max-width: 560px; margin: 0 auto; padding: 24px 20px;">
    <img src="${LOGO}" alt="${COMPANY_INFO.name}" width="40" style="width: 40px; height: auto; display: block; margin: 0 0 20px 0;" />
    ${bodyHtml}
    <p style="margin: 28px 0 0 0; font-size: 12px; line-height: 1.5; color: #999;">${footerHtml}</p>
  </div>
</body></html>`;
}

const productUrl = (id: string, hash = '') => `${SITE}/marketplace/product/${id}${hash}`;
const signoff = `<p style="margin: 0; font-size: 15px; line-height: 1.6; color: #333;">Thanks,<br>${COMPANY_INFO.name}</p>`;

// ---- Review request (about a week after purchase) ----

export type ReviewItem = { productId: string; title: string; designer: string | null };

export function reviewRequestEmail(items: ReviewItem[], email: string) {
  const one = items.length === 1;
  const first = items[0];
  const subject = one ? `How did your ${first.title} turn out?` : 'How did your patterns turn out?';
  const by = (i: ReviewItem) => (i.designer ? ` by @${escapeHtml(i.designer)}` : '');
  const list = items
    .map(i => `<li style="margin: 0 0 8px 0;"><strong>${escapeHtml(i.title)}</strong>${by(i)}: <a href="${productUrl(i.productId, '#reviews')}" style="${a}">leave a review</a></li>`)
    .join('');
  const body = `
    <p style="${p}">Hi there,</p>
    <p style="${p}">${
      one
        ? `Thanks again for getting <strong>${escapeHtml(first.title)}</strong>${by(first)}. If you’ve had a chance to make it, a quick review helps other makers decide, and it means a lot to the designer.`
        : 'Thanks again for your patterns. If you’ve had a chance to make any of them, a quick review helps other makers decide, and it means a lot to the designers.'
    }</p>
    ${one ? `<p style="${p}"><a href="${productUrl(first.productId, '#reviews')}" style="${a}">Leave a review</a>. You can add a photo of what you made, too.</p>` : `<ul style="padding-left: 20px; ${p}">${list}</ul><p style="${p}">You can add a photo of what you made, too.</p>`}
    ${signoff}`;
  const footer = `You’re getting this because you bought ${one ? 'this pattern' : 'these patterns'} on ${COMPANY_INFO.name}. <a href="${unsubscribeUrl(email)}" style="color: #999;">Stop review and update emails</a>.`;
  const text = [
    'Hi there,',
    '',
    one
      ? `Thanks again for getting ${first.title}${first.designer ? ` by @${first.designer}` : ''}. If you've had a chance to make it, a quick review helps other makers decide, and it means a lot to the designer.`
      : "Thanks again for your patterns. If you've had a chance to make any of them, a quick review helps other makers decide, and it means a lot to the designers.",
    '',
    ...items.map(i => `${i.title}: ${productUrl(i.productId, '#reviews')}`),
    '',
    'You can add a photo of what you made, too.',
    '',
    `Thanks,\n${COMPANY_INFO.name}`,
    '',
    `Stop review and update emails: ${unsubscribeUrl(email)}`,
  ].join('\n');
  return { subject, html: wrap(body, 'A quick review helps other makers and the designer.', footer), text };
}

// ---- Updated version ----

export function updateNoticeEmail(
  item: { productId: string; title: string; designer: string | null; note: string | null },
  email: string
) {
  const who = item.designer ? `@${item.designer}` : 'The designer';
  const subject = `${who} updated ${item.title}`;
  const purchases = `${SITE}/dashboard/purchases`;
  const body = `
    <p style="${p}">Hi there,</p>
    <p style="${p}">${escapeHtml(who)} just updated <strong>${escapeHtml(item.title)}</strong>, a pattern you bought. You can download the new version anytime from <a href="${purchases}" style="${a}">My Purchases</a>.</p>
    ${item.note ? `<p style="${p} border-left: 3px solid ${BRAND.line}; padding-left: 12px; color: #555;">${escapeHtml(item.note)}</p>` : ''}
    <p style="${p}">Bought it without an account? Log in or sign up with this email address and it’ll be there.</p>
    ${signoff}`;
  const footer = `You’re getting this because you bought this pattern on ${COMPANY_INFO.name}. <a href="${unsubscribeUrl(email)}" style="color: #999;">Stop review and update emails</a>.`;
  const text = [
    'Hi there,',
    '',
    `${who} just updated ${item.title}, a pattern you bought. Download the new version anytime from My Purchases: ${purchases}`,
    ...(item.note ? ['', `Note from ${who}: ${item.note}`] : []),
    '',
    "Bought it without an account? Log in or sign up with this email address and it'll be there.",
    '',
    `Thanks,\n${COMPANY_INFO.name}`,
    '',
    `Stop review and update emails: ${unsubscribeUrl(email)}`,
  ].join('\n');
  return { subject, html: wrap(body, `There’s a new version of ${item.title}.`, footer), text };
}

// ---- To the designer: new review ----

export function newReviewEmail(r: { productId: string; title: string; rating: number; comment: string | null }) {
  const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
  const subject = `New ${r.rating}-star review on ${r.title}`;
  const excerpt = r.comment ? r.comment.slice(0, 400) : null;
  const body = `
    <p style="${p}">Hi there,</p>
    <p style="${p}">Someone just reviewed <strong>${escapeHtml(r.title)}</strong>:</p>
    <p style="${p} font-size: 18px; color: ${BRAND.ink}; letter-spacing: 1px;">${stars}</p>
    ${excerpt ? `<p style="${p} border-left: 3px solid ${BRAND.line}; padding-left: 12px; color: #555;">${escapeHtml(excerpt)}</p>` : ''}
    <p style="${p}"><a href="${productUrl(r.productId, '#reviews')}" style="${a}">See the review</a></p>
    ${signoff}`;
  const footer = `You’re getting this because you sell on ${COMPANY_INFO.name}.`;
  const text = [
    'Hi there,',
    '',
    `Someone just reviewed ${r.title}: ${stars}`,
    ...(excerpt ? ['', excerpt] : []),
    '',
    `See the review: ${productUrl(r.productId, '#reviews')}`,
    '',
    `Thanks,\n${COMPANY_INFO.name}`,
  ].join('\n');
  return { subject, html: wrap(body, `${stars} on ${r.title}`, footer), text };
}

// ---- Sending ----

export async function sendNote(
  to: string,
  email: { subject: string; html: string; text: string },
  opts: { unsubscribe?: boolean; idempotencyKey?: string } = {}
) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: 'RESEND_API_KEY missing' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(opts.idempotencyKey && { 'Idempotency-Key': opts.idempotencyKey }),
    },
    body: JSON.stringify({
      from: NOTE_FROM,
      to: [to],
      reply_to: NOTE_REPLY_TO,
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(opts.unsubscribe && { headers: { 'List-Unsubscribe': `<${unsubscribeUrl(to)}>` } }),
    }),
  });
  if (!res.ok) return { ok: false, error: `${res.status} ${await res.text().catch(() => '')}`.slice(0, 300) };
  return { ok: true };
}
