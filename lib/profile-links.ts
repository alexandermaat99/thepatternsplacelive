/**
 * Designer profile links: validation, and how each link is shown (icon kind +
 * a short label taken from the URL). Shared by the editor, the API and the
 * public shop page.
 */
export const MAX_PROFILE_LINKS = 5;
const MAX_URL_LENGTH = 300;

export type ProfileLink = { url: string };
export type LinkKind =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'pinterest'
  | 'facebook'
  | 'etsy'
  | 'ravelry'
  | 'thepatternsplace'
  | 'website';

/**
 * "instagram.com/kara" -> "https://instagram.com/kara". Returns null for
 * anything that isn't a normal web link (javascript:, mailto:, garbage).
 */
export function normalizeLinkUrl(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  if (s.startsWith('@')) s = `instagram.com/${s.slice(1)}`; // "@handle" -> Instagram
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (!u.hostname.includes('.') || u.username || u.password) return null;
  const out = u.toString().replace(/\/$/, '');
  return out.length <= MAX_URL_LENGTH ? out : null;
}

/** Clean, dedupe and cap a list of raw links. Invalid ones are reported. */
export function cleanLinks(raw: unknown): { links: ProfileLink[]; invalid: string[] } {
  const invalid: string[] = [];
  const seen = new Set<string>();
  const links: ProfileLink[] = [];
  if (!Array.isArray(raw)) return { links, invalid };
  for (const item of raw) {
    const value = typeof item === 'string' ? item : typeof item?.url === 'string' ? item.url : '';
    if (!value.trim()) continue;
    const url = normalizeLinkUrl(value);
    if (!url) {
      invalid.push(value.trim().slice(0, 60));
      continue;
    }
    if (seen.has(url.toLowerCase())) continue;
    seen.add(url.toLowerCase());
    links.push({ url });
  }
  return { links: links.slice(0, MAX_PROFILE_LINKS), invalid };
}

export function linkKind(url: string): LinkKind {
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return 'website';
  }
  if (host === 'thepatternsplace.com') return 'thepatternsplace';
  if (host === 'instagram.com' || host === 'instagr.am') return 'instagram';
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  if (host === 'youtube.com' || host === 'youtu.be' || host.endsWith('.youtube.com')) return 'youtube';
  if (host.startsWith('pinterest.') || host === 'pin.it') return 'pinterest';
  if (host === 'facebook.com' || host === 'fb.com' || host.endsWith('.facebook.com')) return 'facebook';
  if (host === 'etsy.com' || host.endsWith('.etsy.com')) return 'etsy';
  if (host === 'ravelry.com' || host.endsWith('.ravelry.com')) return 'ravelry';
  return 'website';
}

/** Short label: "@kara" for social handles, "karapatterns.com" for sites. */
export function linkLabel(url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const host = u.hostname.replace(/^www\./, '');
  const first = u.pathname.split('/').filter(Boolean)[0];
  const kind = linkKind(url);
  if ((kind === 'instagram' || kind === 'tiktok' || kind === 'pinterest') && first) {
    return `@${first.replace(/^@/, '')}`;
  }
  if (kind === 'youtube' && first) return first.startsWith('@') ? first : 'YouTube';
  if (kind === 'etsy') return first === 'shop' ? `Etsy: ${u.pathname.split('/')[2] ?? 'shop'}` : 'Etsy';
  if (kind === 'ravelry') return 'Ravelry';
  if (kind === 'thepatternsplace') {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'marketplace' && parts[1] === 'seller' && parts[2]) return `@${parts[2]}`;
    if (parts[0] === 'marketplace' && parts[1] === 'product') return 'My pattern';
    if (parts[0] === 'fabric') return 'Fabric';
    return "The Pattern's Place";
  }
  if (kind === 'facebook') return first ? `Facebook: ${first}` : 'Facebook';
  return host + (u.pathname !== '/' && u.pathname.length < 24 ? u.pathname : '');
}

/** Split text into plain parts and URL parts, so bios can show clickable links. */
export function splitLinks(text: string): { text: string; url?: string }[] {
  const parts: { text: string; url?: string }[] = [];
  const re = /\b((?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,!?;:'"])/gi;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) parts.push({ text: text.slice(last, i) });
    const url = normalizeLinkUrl(m[0]);
    parts.push(url ? { text: m[0], url } : { text: m[0] });
    last = i + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Links to our own site open in the same tab and aren't marked nofollow. */
export function isOwnSite(url: string): boolean {
  return linkKind(url) === 'thepatternsplace';
}
