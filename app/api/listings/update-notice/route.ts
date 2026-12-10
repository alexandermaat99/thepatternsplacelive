import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { sendUpdateNotice } from '@/lib/daily-emails';

export const maxDuration = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ownProduct(productId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Please log in.' }, { status: 401 }) };
  if (!UUID.test(productId)) return { error: NextResponse.json({ error: 'Invalid request' }, { status: 400 }) };
  const { data: product } = await supabase.from('products').select('id, user_id').eq('id', productId).maybeSingle();
  if (!product || product.user_id !== user.id) {
    return { error: NextResponse.json({ error: 'Listing not found.' }, { status: 404 }) };
  }
  return { user, product };
}

async function buyerCount(productId: string, sellerId: string) {
  const { data } = await createServiceRoleClient()
    .from('orders')
    .select('buyer_email, buyer_id')
    .eq('product_id', productId)
    .eq('status', 'completed');
  const emails = new Set(
    (data ?? [])
      .filter(o => o.buyer_id !== sellerId && o.buyer_email && !o.buyer_email.endsWith('.invalid'))
      .map(o => o.buyer_email!.trim().toLowerCase())
  );
  return emails.size;
}

/** GET ?productId= : how many people bought this pattern (the designer's own listing only). */
export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get('productId') ?? '';
  const r = await ownProduct(productId);
  if ('error' in r) return r.error;
  return NextResponse.json({ buyers: await buyerCount(productId, r.user.id) });
}

/** POST { productId, note? } : email everyone who bought it that there's a new version. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const productId = typeof body?.productId === 'string' ? body.productId : '';
  const r = await ownProduct(productId);
  if ('error' in r) return r.error;
  const note = typeof body?.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 500) : null;

  const service = createServiceRoleClient();
  // One notice a day per pattern, so a designer can't flood their buyers.
  const since = new Date(Date.now() - 864e5).toISOString();
  const { data: recent } = await service
    .from('pattern_update_notices')
    .select('id')
    .eq('product_id', productId)
    .gte('created_at', since)
    .limit(1);
  if (recent?.length) {
    return NextResponse.json(
      { error: 'Your buyers already got an update email for this pattern today. Try again tomorrow.' },
      { status: 429 }
    );
  }
  const { data: notice, error } = await service
    .from('pattern_update_notices')
    .insert({ product_id: productId, seller_id: r.user.id, note })
    .select('id')
    .single();
  if (error || !notice) {
    console.error('Update notice insert failed:', error);
    return NextResponse.json({ error: 'Could not send the update. Please try again.' }, { status: 500 });
  }
  const result = await sendUpdateNotice(service, notice.id);
  return NextResponse.json({ success: true, sent: result.sent, waiting: result.status === 'waiting' });
}
