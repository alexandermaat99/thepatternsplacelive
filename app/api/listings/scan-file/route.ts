import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { scanZip } from '@/lib/zip-scan';
import { alertAdmin } from '@/lib/admin-alert';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';

export const maxDuration = 60;
const MAX_ZIP_BYTES = 60 * 1024 * 1024;

/**
 * POST { path }: safety-check a .zip the designer just uploaded to
 * product-files. Records the result (a listing can't go live with an
 * unchecked zip) and deletes the file if it fails.
 */
export async function POST(request: NextRequest) {
  const limit = rateLimit(`scan:${getClientIdentifier(request)}`, RATE_LIMITS.STANDARD);
  if (!limit.success) return NextResponse.json({ error: 'Too many uploads. Please wait a minute.' }, { status: 429 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const path = typeof body?.path === 'string' ? body.path : '';
  if (!path.startsWith(`${user.id}/`) || !path.toLowerCase().endsWith('.zip') || path.includes('..')) {
    return NextResponse.json({ error: 'Invalid file.' }, { status: 400 });
  }

  const service = createServiceRoleClient();
  const { data: file, error: dlError } = await service.storage.from('product-files').download(path);
  if (dlError || !file) return NextResponse.json({ error: 'We couldn’t find that upload. Please try again.' }, { status: 404 });

  let result;
  if (file.size > MAX_ZIP_BYTES) {
    result = { ok: false, dangerous: false, formats: [], hasPdf: false, fileCount: 0, totalSize: 0, issues: ['This .zip is over 60 MB. Please make it smaller.'] };
  } else {
    try {
      result = scanZip(Buffer.from(await file.arrayBuffer()));
    } catch (e) {
      console.error('Zip scan crashed:', e);
      result = { ok: false, dangerous: false, formats: [], hasPdf: false, fileCount: 0, totalSize: 0, issues: ['We couldn’t read this .zip. It may be damaged.'] };
    }
  }

  const { error: saveError } = await service.from('product_file_scans').upsert({
    path,
    owner_id: user.id,
    ok: result.ok,
    dangerous: result.dangerous,
    formats: result.formats,
    has_pdf: result.hasPdf,
    file_count: result.fileCount,
    total_size: result.totalSize,
    issues: result.issues,
    scanned_at: new Date().toISOString(),
  });
  if (saveError) {
    console.error('Saving file scan failed:', saveError);
    await service.storage.from('product-files').remove([path]);
    return NextResponse.json({ error: 'We couldn’t check this file right now. Please try again later.' }, { status: 500 });
  }

  if (!result.ok) {
    await service.storage.from('product-files').remove([path]);
    if (result.dangerous) {
      const { data: profile } = await service.from('profiles').select('username').eq('id', user.id).maybeSingle();
      alertAdmin(
        'A designer uploaded a .zip with harmful-looking files',
        `@${profile?.username ?? user.id} uploaded a .zip that failed the safety check. It was deleted and can't be listed.\n\n${result.issues.join('\n')}`
      ).catch(() => {});
    }
  }

  return NextResponse.json({
    ok: result.ok,
    issues: result.issues,
    formats: result.formats,
    hasPdf: result.hasPdf,
    fileCount: result.fileCount,
  });
}
