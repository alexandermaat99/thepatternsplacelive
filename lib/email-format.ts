import { COMPANY_INFO } from './company-info';

/** Escape text for HTML email bodies (titles and descriptions are written by sellers). */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Preview of a description for emails: cut at a word boundary near `max`
 * characters, with an ellipsis when shortened.
 */
export function previewText(text: string, max = 400): { text: string; truncated: boolean } {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return { text: clean, truncated: false };
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!?-]+$/, '');
  return { text: `${trimmed}…`, truncated: true };
}

export function productPageUrl(productId: string): string {
  return `${COMPANY_INFO.urls.website}/marketplace/product/${productId}`;
}

export const PURCHASES_URL = `${COMPANY_INFO.urls.website}/dashboard/purchases`;
