import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { reviewRequestEmail, sendNote, updateNoticeEmail, type ReviewItem } from '@/lib/buyer-emails';

/**
 * Jobs run once a day by /api/cron/daily:
 *  - review requests, about a week after purchase, only while the pattern is live
 *  - "updated version" emails a designer asked for, once the listing is live
 */

type Service = ReturnType<typeof createServiceRoleClient>;

const DAY = 864e5;
const REVIEW_AFTER_DAYS = 7;
const REVIEW_GIVE_UP_DAYS = 35;
const MAX_REVIEW_EMAILS_PER_RUN = 100;

const realEmail = (e: string | null | undefined): e is string =>
  !!e && e.includes('@') && !e.endsWith('.invalid') && !e.endsWith('@example.test');

/** Live = published and not hidden by an admin or a listing review. */
export async function isProductLive(service: Service, productId: string, isActive: boolean) {
  if (!isActive) return false;
  const { data, error } = await service.rpc('is_product_hidden', { p_product_id: productId });
  if (error) return false;
  return data !== true;
}

async function optedOut(service: Service, emails: string[]) {
  if (emails.length === 0) return new Set<string>();
  const { data } = await service
    .from('email_opt_outs')
    .select('email')
    .in('email', emails.map(e => e.toLowerCase()));
  return new Set((data ?? []).map(r => r.email));
}

export async function sendReviewRequests(service: Service, now = Date.now()) {
  const from = new Date(now - REVIEW_GIVE_UP_DAYS * DAY).toISOString();
  const to = new Date(now - REVIEW_AFTER_DAYS * DAY).toISOString();
  const { data: orders, error } = await service
    .from('orders')
    .select('id, product_id, buyer_id, buyer_email, seller_id, created_at')
    .eq('status', 'completed')
    .is('review_request_sent_at', null)
    .gte('created_at', from)
    .lte('created_at', to)
    .order('created_at', { ascending: true })
    .limit(500);
  if (error) throw new Error(`orders: ${error.message}`);
  if (!orders?.length) return { sent: 0, skipped: 0, waiting: 0 };

  const productIds = [...new Set(orders.map(o => o.product_id))];
  const buyerIds = [...new Set(orders.map(o => o.buyer_id).filter(Boolean))] as string[];
  const [{ data: products }, { data: reviews }, { data: admins }] = await Promise.all([
    service.from('products').select('id, title, user_id, is_active').in('id', productIds),
    buyerIds.length
      ? service.from('reviews').select('product_id, buyer_id').in('buyer_id', buyerIds)
      : Promise.resolve({ data: [] as { product_id: string; buyer_id: string }[] }),
    service.from('profiles').select('id').eq('admin', true),
  ]);
  const productById = new Map((products ?? []).map(p => [p.id, p]));
  const reviewed = new Set((reviews ?? []).map(r => `${r.buyer_id}:${r.product_id}`));
  const adminIds = new Set((admins ?? []).map(a => a.id));
  const sellerIds = [...new Set((products ?? []).map(p => p.user_id))];
  const { data: sellers } = await service.from('profiles').select('id, username').in('id', sellerIds);
  const usernameOf = new Map((sellers ?? []).map(s => [s.id, s.username as string | null]));

  const live = new Map<string, boolean>();
  for (const id of productIds) {
    const p = productById.get(id);
    live.set(id, p ? await isProductLive(service, id, p.is_active) : false);
  }

  const blocked = await optedOut(service, orders.map(o => o.buyer_email).filter(realEmail));
  const done: string[] = []; // mark these as handled (sent or never sending)
  const byEmail = new Map<string, { orderIds: string[]; items: ReviewItem[] }>();
  let waiting = 0;

  for (const o of orders) {
    const email = o.buyer_email?.trim().toLowerCase();
    const product = productById.get(o.product_id);
    const neverSend =
      !realEmail(email) ||
      !product ||
      (o.buyer_id && adminIds.has(o.buyer_id)) ||
      o.buyer_id === o.seller_id ||
      (o.buyer_id && reviewed.has(`${o.buyer_id}:${o.product_id}`)) ||
      blocked.has(email!);
    if (neverSend) {
      done.push(o.id);
      continue;
    }
    if (!live.get(o.product_id)) {
      waiting++; // try again tomorrow, until the give-up window passes
      continue;
    }
    const entry = byEmail.get(email!) ?? { orderIds: [], items: [] };
    entry.orderIds.push(o.id);
    if (!entry.items.some(i => i.productId === o.product_id)) {
      entry.items.push({ productId: o.product_id, title: product.title, designer: usernameOf.get(product.user_id) ?? null });
    }
    byEmail.set(email!, entry);
  }

  let sent = 0;
  for (const [email, entry] of [...byEmail].slice(0, MAX_REVIEW_EMAILS_PER_RUN)) {
    const result = await sendNote(email, reviewRequestEmail(entry.items, email), {
      unsubscribe: true,
      idempotencyKey: `review-request:${entry.orderIds.sort().join(',')}`.slice(0, 256),
    });
    if (result.ok) {
      sent++;
      done.push(...entry.orderIds);
    } else {
      console.error('Review request email failed:', result.error);
    }
    await new Promise(r => setTimeout(r, 250));
  }

  if (done.length) {
    await service.from('orders').update({ review_request_sent_at: new Date(now).toISOString() }).in('id', done);
  }
  return { sent, skipped: done.length - sent, waiting };
}

/** Send one "updated version" notice to everyone who bought the pattern. */
export async function sendUpdateNotice(service: Service, noticeId: string) {
  const { data: notice } = await service
    .from('pattern_update_notices')
    .select('id, product_id, seller_id, note, sent_at')
    .eq('id', noticeId)
    .maybeSingle();
  if (!notice || notice.sent_at) return { sent: 0, status: 'already sent' as const };
  const { data: product } = await service
    .from('products')
    .select('id, title, user_id, is_active')
    .eq('id', notice.product_id)
    .maybeSingle();
  if (!product) return { sent: 0, status: 'no product' as const };
  if (!(await isProductLive(service, product.id, product.is_active))) return { sent: 0, status: 'waiting' as const };

  const { data: seller } = await service.from('profiles').select('username').eq('id', product.user_id).maybeSingle();
  const { data: orders } = await service
    .from('orders')
    .select('buyer_email, buyer_id')
    .eq('product_id', product.id)
    .eq('status', 'completed');
  const emails = [
    ...new Set(
      (orders ?? [])
        .filter(o => o.buyer_id !== product.user_id)
        .map(o => o.buyer_email?.trim().toLowerCase())
        .filter(realEmail)
    ),
  ];
  const blocked = await optedOut(service, emails);
  // Claim the notice first so a second run can't send it twice.
  const { data: claimed } = await service
    .from('pattern_update_notices')
    .update({ sent_at: new Date().toISOString() })
    .eq('id', notice.id)
    .is('sent_at', null)
    .select('id');
  if (!claimed?.length) return { sent: 0, status: 'already sent' as const };

  let sent = 0;
  for (const email of emails) {
    if (blocked.has(email)) continue;
    const result = await sendNote(
      email,
      updateNoticeEmail({ productId: product.id, title: product.title, designer: seller?.username ?? null, note: notice.note }, email),
      { unsubscribe: true, idempotencyKey: `update-notice:${notice.id}:${email}`.slice(0, 256) }
    );
    if (result.ok) sent++;
    else console.error('Update notice email failed:', result.error);
    await new Promise(r => setTimeout(r, 250));
  }
  await service.from('pattern_update_notices').update({ sent_count: sent }).eq('id', notice.id);
  return { sent, status: 'sent' as const };
}

export async function sendPendingUpdateNotices(service: Service) {
  const { data: pending } = await service
    .from('pattern_update_notices')
    .select('id')
    .is('sent_at', null)
    .order('created_at', { ascending: true })
    .limit(50);
  let sent = 0;
  let waiting = 0;
  for (const n of pending ?? []) {
    const r = await sendUpdateNotice(service, n.id);
    sent += r.sent;
    if (r.status === 'waiting') waiting++;
  }
  return { emails: sent, waiting };
}
