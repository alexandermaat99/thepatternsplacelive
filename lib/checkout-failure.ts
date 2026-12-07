import { alertAdmin } from '@/lib/admin-alert';

/**
 * Email the admin when checkout fails on our side (500s), with enough detail
 * to diagnose it later. Vercel's Hobby plan only keeps server logs for about
 * an hour, so without this a failed checkout leaves no trace.
 */
export async function reportCheckoutFailure(p: {
  stage: string;
  error: unknown;
  userAgent?: string | null;
  signedIn: boolean;
  patternIds: string[];
  fabric: { baseSku: string; yards: number }[];
}) {
  const e = p.error as { message?: string; type?: string; code?: string; param?: string; details?: string; hint?: string } | null;
  const detail = [
    e?.message && `Message: ${e.message}`,
    e?.type && `Type: ${e.type}`,
    e?.code && `Code: ${e.code}`,
    e?.param && `Param: ${e.param}`,
    e?.details && `Details: ${e.details}`,
    e?.hint && `Hint: ${e.hint}`,
  ]
    .filter(Boolean)
    .join('\n');
  await alertAdmin(
    `Checkout failed (${p.stage})`,
    `A shopper's checkout failed before reaching Stripe.\n\nStage: ${p.stage}\n${detail || String(p.error)}\n\nCart: ${p.patternIds.length} pattern(s) [${p.patternIds.join(', ') || 'none'}], ${p.fabric.length} fabric line(s) [${p.fabric.map(f => `${f.baseSku} ${f.yards} yd`).join(', ') || 'none'}]\nSigned in: ${p.signedIn ? 'yes' : 'no'}\nBrowser: ${p.userAgent ?? 'unknown'}\nTime: ${new Date().toISOString()}`
  );
}
