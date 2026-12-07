/**
 * Rough browser label from a user agent, for spotting where checkouts drop off
 * (e.g. people tapping an ad and paying inside Instagram's built-in browser).
 */
export type BrowserKind =
  | 'instagram-app'
  | 'facebook-app'
  | 'tiktok-app'
  | 'other-app'
  | 'safari'
  | 'chrome'
  | 'firefox'
  | 'edge'
  | 'other';

export function browserKind(ua: string | null | undefined): BrowserKind {
  const s = ua ?? '';
  if (/Instagram/i.test(s)) return 'instagram-app';
  if (/FBAN|FBAV|FB_IAB|FBIOS|\[FB/i.test(s)) return 'facebook-app';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(s)) return 'tiktok-app';
  if (/Pinterest|Snapchat|LinkedInApp|Twitter|GSA\//i.test(s)) return 'other-app';
  if (/Edg\//.test(s)) return 'edge';
  if (/Firefox|FxiOS/.test(s)) return 'firefox';
  if (/Chrome|CriOS/.test(s)) return 'chrome';
  if (/Safari/.test(s)) return 'safari';
  return 'other';
}

export function isInAppBrowser(ua: string | null | undefined): boolean {
  return browserKind(ua).endsWith('-app');
}

export function deviceKind(ua: string | null | undefined): 'phone' | 'tablet' | 'computer' {
  const s = ua ?? '';
  if (/iPad|Tablet/i.test(s)) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(s)) return 'phone';
  return 'computer';
}

export const BROWSER_LABELS: Record<BrowserKind, string> = {
  'instagram-app': 'Instagram app',
  'facebook-app': 'Facebook app',
  'tiktok-app': 'TikTok app',
  'other-app': 'In-app browser',
  safari: 'Safari',
  chrome: 'Chrome',
  firefox: 'Firefox',
  edge: 'Edge',
  other: 'Other',
};
