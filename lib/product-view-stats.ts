import { createServiceRoleClient } from '@/lib/supabase/service-role';

export type ViewStats = { week: number; total: number };

/**
 * Page views per pattern, for the designer's own dashboard. product_views is
 * not readable through RLS, so this uses the service role: callers must only
 * pass ids of products the signed-in designer owns.
 * Views by the designer themselves are never recorded.
 */
export async function getViewStats(productIds: string[]): Promise<Map<string, ViewStats>> {
  const stats = new Map<string, ViewStats>();
  if (productIds.length === 0) return stats;
  const service = createServiceRoleClient();
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const count = async (productId: string, since?: string) => {
    let q = service
      .from('product_views')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', productId);
    if (since) q = q.gte('created_at', since);
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  };
  try {
    await Promise.all(
      productIds.map(async id => {
        const [week, total] = await Promise.all([count(id, weekAgo), count(id)]);
        stats.set(id, { week, total });
      })
    );
  } catch (e) {
    console.error('Could not load view stats:', e);
    return new Map();
  }
  return stats;
}

/** Search engines, link previews (Facebook, iMessage, Slack...) and test browsers. */
export function isBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|preview|headless|lighthouse|pingdom|uptime|curl|wget|python-requests|node-fetch/i.test(
    userAgent
  );
}
