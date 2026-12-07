import { COMPANY_INFO } from '@/lib/company-info';
import { escapeHtml } from '@/lib/email-format';

/**
 * "New for your shop" announcement to designers. Same look as the purchase
 * emails (logo header, brand rose, white card). Plain-text version included
 * for mail apps that don't show HTML.
 */

const SITE = COMPANY_INFO.urls.website;
const LOGO = `${SITE}/icons/apple-touch-icon.png`;
const ROSE = '#E8A598';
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

export function sellerUpdateEmail(firstName?: string | null) {
  const hi = firstName?.trim() ? `Hi ${escapeHtml(firstName.trim())},` : 'Hi there,';

  const featureHtml = FEATURES.map(
    f => `
              <tr>
                <td style="padding: 0 0 22px 0;">
                  <p style="margin: 0 0 4px 0; font-size: 16px; font-weight: 600; color: #222;">${f.title}</p>
                  <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #555;">${f.body}</p>
                  ${f.link ? `<p style="margin: 8px 0 0 0; font-size: 14px;"><a href="${f.link.href}" style="color: ${ROSE_DARK}; font-weight: 600; text-decoration: none;">${f.link.label} &rarr;</a></p>` : ''}
                </td>
              </tr>`
  ).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${SELLER_UPDATE_SUBJECT}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${PREVIEW}</div>
  <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5; padding: 20px;">
    <tr>
      <td align="center" style="padding: 20px 12px;">
        <table role="presentation" style="max-width: 600px; width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, ${ROSE}15 0%, ${ROSE}08 50%, ${ROSE}25 100%); padding: 36px 30px 30px; text-align: center; border-bottom: 2px solid ${ROSE}30;">
              <img src="${LOGO}" alt="${COMPANY_INFO.name}" width="60" style="width: 60px; height: auto; display: block; margin: 0 auto 16px;" />
              <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 600; letter-spacing: 1.5px; text-transform: uppercase; color: ${ROSE_DARK};">For designers</p>
              <h1 style="color: #222; margin: 0; font-size: 26px; font-weight: 700;">New for your shop</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 32px 30px 8px;">
              <p style="margin: 0 0 8px 0; font-size: 16px; color: #333;">${hi}</p>
              <p style="margin: 0 0 28px 0; font-size: 16px; color: #555;">A few new things for your shop on ${COMPANY_INFO.name}:</p>
              <table role="presentation" style="width: 100%; border-collapse: collapse;">${featureHtml}
              </table>
            </td>
          </tr>

          <!-- Button -->
          <tr>
            <td align="center" style="padding: 4px 30px 32px;">
              <a href="${MY_PRODUCTS}" style="display: inline-block; background: ${ROSE_DARK}; color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 999px;">See it in My Products</a>
            </td>
          </tr>

          <!-- Sign-off -->
          <tr>
            <td style="padding: 0 30px 32px;">
              <p style="margin: 0 0 16px 0; font-size: 15px; color: #555;">Questions or ideas? Just reply to this email.</p>
              <p style="margin: 0 0 10px 0; font-size: 15px; color: #333;">Thanks for being here,</p>
              <img src="${LOGO}" alt="" width="33" style="width: 33px; height: auto; display: block; margin-bottom: 6px;" />
              <p style="margin: 0; font-size: 15px;"><strong style="color: ${ROSE_DARK};">${COMPANY_INFO.name}</strong></p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9f9f9; padding: 20px 30px; text-align: center; border-top: 1px solid #eee;">
              <p style="margin: 0 0 6px 0; color: #888; font-size: 12px; line-height: 1.5;">
                Indie patterns, human-made, and never used to train AI.
              </p>
              <p style="margin: 0; color: #888; font-size: 12px; line-height: 1.5;">
                You’re getting this because you sell on ${COMPANY_INFO.name}.<br>
                <a href="${SITE}" style="color: ${ROSE_DARK}; text-decoration: none;">${SITE.replace('https://', '')}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    firstName?.trim() ? `Hi ${firstName.trim()},` : 'Hi there,',
    '',
    `A few new things for your shop on ${COMPANY_INFO.name}:`,
    '',
    ...FEATURES.flatMap(f => [f.title.toUpperCase(), f.body, ...(f.link ? [`${f.link.label}: ${f.link.href}`] : []), '']),
    `See it in My Products: ${MY_PRODUCTS}`,
    '',
    'Questions or ideas? Just reply to this email.',
    '',
    'Thanks for being here,',
    COMPANY_INFO.name,
    '',
    `You’re getting this because you sell on ${COMPANY_INFO.name}. ${SITE}`,
  ].join('\n');

  return { subject: SELLER_UPDATE_SUBJECT, html, text };
}
