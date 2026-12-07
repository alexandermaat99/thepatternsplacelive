import { COMPANY_INFO } from '@/lib/company-info';
import { escapeHtml } from '@/lib/email-format';

/**
 * "New for your shop" announcement to designers, written as a short personal
 * note with the logo. Plain-text version included.
 */

const SITE = COMPANY_INFO.urls.website;
const LOGO = `${SITE}/icons/apple-touch-icon.png`;
const ROSE_DARK = '#d99184';
const MY_PRODUCTS = `${SITE}/dashboard/my-products`;

export const SELLER_UPDATE_SUBJECT = 'New for your shop: discount codes, drafts, and more';
const PREVIEW = 'Make your own discount codes, save listings as drafts, and hide listings anytime.';

type Feature = { title: string; body: string; link?: { href: string; label: string } };

const FEATURES: Feature[] = [
  {
    title: 'Make your own discount codes',
    body:
      'Running a sale or thanking your followers? Create codes for your patterns: pick a code, a percent off, and whether it works on all your patterns or just some. Add an end date or a use limit if you like. Each code has a share link that applies the discount automatically, so it’s easy to post on Instagram or send to your newsletter. The discount comes out of your sale, and our fee is worked out on the discounted price.',
    link: { href: `${SITE}/dashboard/discount-codes`, label: 'Make a code' },
  },
  {
    title: 'Save a listing as a draft',
    body:
      'Still working on photos or the final PDF? There’s now a “Save as draft” button next to Publish. A draft only needs a title, and only you can see it. If you leave the page before publishing, we’ll ask if you’d like to save a draft, so your work isn’t lost.',
  },
  {
    title: 'Hide a listing anytime',
    body:
      'Updating a pattern or taking a break? Each listing in My Products now has a Hide button. Hidden listings disappear from the shop and come back with one tap, and you can still open them to check how they look.',
  },
];

/** Sender: a person's name reads as a personal note (Gmail's main inbox, not Updates). */
export const SELLER_UPDATE_FROM = `Alexander at ${COMPANY_INFO.name} <hello@thepatternsplace.com>`;

export function sellerUpdateEmail(firstName?: string | null) {
  const hi = firstName?.trim() ? `Hi ${escapeHtml(firstName.trim())},` : 'Hi there,';
  const p = 'margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #333;';
  const link = `color: ${ROSE_DARK}; text-decoration: underline;`;

  const featureHtml = FEATURES.map(
    f => `
      <p style="margin: 0 0 4px 0; font-size: 15px; font-weight: 600; color: #222;">${f.title}</p>
      <p style="${p}">${f.body}${f.link ? ` <a href="${f.link.href}" style="${link}">${f.link.label}</a>` : ''}</p>`
  ).join('');

  // Deliberately light: small logo, plain text, links instead of buttons, no
  // boxed footer. Designed newsletters get sorted into Gmail's Updates or
  // Promotions tabs; a personal-looking note usually stays in the main inbox.
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${PREVIEW}</div>
  <div style="max-width: 560px; margin: 0 auto; padding: 24px 20px;">
    <img src="${LOGO}" alt="${COMPANY_INFO.name}" width="40" style="width: 40px; height: auto; display: block; margin: 0 0 20px 0;" />
    <p style="${p}">${hi}</p>
    <p style="${p}">I wanted to share a few new things for your shop on ${COMPANY_INFO.name}:</p>
    ${featureHtml}
    <p style="${p}">You can find all of it in <a href="${MY_PRODUCTS}" style="${link}">My Products</a>.</p>
    <p style="${p}">Questions or ideas? Just reply to this email, I read every one.</p>
    <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #333;">Thanks for being here,<br>Alexander<br><span style="color: #888;">${COMPANY_INFO.name}</span></p>
    <p style="margin: 28px 0 0 0; font-size: 12px; line-height: 1.5; color: #999;">You’re getting this because you sell on ${COMPANY_INFO.name}.</p>
  </div>
</body>
</html>`;

  const text = [
    firstName?.trim() ? `Hi ${firstName.trim()},` : 'Hi there,',
    '',
    `I wanted to share a few new things for your shop on ${COMPANY_INFO.name}:`,
    '',
    ...FEATURES.flatMap(f => [f.title, f.body + (f.link ? ` ${f.link.label}: ${f.link.href}` : ''), '']),
    `You can find all of it in My Products: ${MY_PRODUCTS}`,
    '',
    'Questions or ideas? Just reply to this email, I read every one.',
    '',
    'Thanks for being here,',
    'Alexander',
    COMPANY_INFO.name,
    '',
    `You’re getting this because you sell on ${COMPANY_INFO.name}.`,
  ].join('\n');

  return { subject: SELLER_UPDATE_SUBJECT, html, text };
}
