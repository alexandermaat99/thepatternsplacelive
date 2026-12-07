import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { watermarkPDF, isPDF } from '@/lib/watermark';
import { displayFileName } from '@/lib/purchase-files';

/**
 * GET /api/purchases/download?product=<id>&file=<index>
 *
 * Lets a signed-in buyer download a file from a pattern they bought, any time.
 * PDFs are watermarked with the buyer's email, the same as the copy emailed
 * at purchase. The watermarked copy is saved once per order (private, under
 * deliveries/) and the browser is redirected to a short-lived signed link,
 * which also gets around the ~4.5MB limit on function responses.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = 'product-files';

function fail(status: number, message: string) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const productId = url.searchParams.get('product') ?? '';
  const fileIndex = Number(url.searchParams.get('file'));
  if (!UUID_RE.test(productId) || !Number.isInteger(fileIndex) || fileIndex < 0) {
    return fail(400, 'Invalid download link.');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    // Send them to log in, then back to their purchases.
    return NextResponse.redirect(
      new URL(`/auth/login?redirect=${encodeURIComponent('/dashboard/purchases')}`, url.origin)
    );
  }

  const service = createServiceRoleClient();

  const { data: order } = await service
    .from('orders')
    .select('id, buyer_email')
    .eq('product_id', productId)
    .eq('buyer_id', user.id)
    .eq('status', 'completed')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!order) return fail(403, "We couldn't find a purchase of this pattern on your account.");

  // Service role: buyers keep access even if the listing was later hidden.
  const { data: product } = await service
    .from('products')
    .select('files')
    .eq('id', productId)
    .maybeSingle();
  const filePath: string | undefined = product?.files?.[fileIndex];
  if (!filePath) return fail(404, 'That file is no longer available. Contact us and we’ll help.');

  const fileName = displayFileName(filePath, fileIndex);
  let downloadPath = filePath;

  if (isPDF(filePath, '')) {
    // One watermarked copy per order and source file (a new upload by the
    // designer has a new path, so it gets a fresh copy).
    const safeSource = filePath.replace(/[^a-zA-Z0-9._-]/g, '_');
    const cachedPath = `deliveries/${order.id}/${safeSource}`;

    const { data: existing } = await service.storage
      .from(BUCKET)
      .list(`deliveries/${order.id}`, { search: safeSource, limit: 1 });
    const alreadyMade = existing?.some(f => f.name === safeSource);

    if (alreadyMade) {
      downloadPath = cachedPath;
    } else {
      const { data: original, error: dlError } = await service.storage.from(BUCKET).download(filePath);
      if (dlError || !original) {
        console.error('Purchase download: could not read file', filePath, dlError);
        return fail(500, 'Something went wrong getting your file. Please try again.');
      }
      try {
        const watermarkEmail = order.buyer_email || user.email || '';
        const marked = await watermarkPDF(new Uint8Array(await original.arrayBuffer()), watermarkEmail);
        const { error: upError } = await service.storage
          .from(BUCKET)
          .upload(cachedPath, marked, { contentType: 'application/pdf', upsert: true });
        if (upError) throw upError;
        downloadPath = cachedPath;
      } catch (error) {
        // Same fallback as the purchase email: deliver the original.
        console.error('Purchase download: watermarking failed, sending original', filePath, error);
      }
    }
  }

  const { data: signed, error: signError } = await service.storage
    .from(BUCKET)
    .createSignedUrl(downloadPath, 300, { download: fileName });
  if (signError || !signed?.signedUrl) {
    console.error('Purchase download: could not sign URL', downloadPath, signError);
    return fail(500, 'Something went wrong getting your file. Please try again.');
  }

  return NextResponse.redirect(signed.signedUrl, { headers: { 'Cache-Control': 'no-store' } });
}
