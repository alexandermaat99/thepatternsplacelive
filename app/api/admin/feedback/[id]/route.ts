import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserWithProfileServer } from '@/lib/auth-helpers-server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

/** POST /api/admin/feedback/:id  { handled: boolean }  Admin only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getCurrentUserWithProfileServer();
  if (!auth?.user || !auth.profile?.admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { handled?: unknown };
  const handled = body.handled === true;
  const { error } = await createServiceRoleClient()
    .from('feedback')
    .update(handled ? { handled_at: new Date().toISOString(), handled_by: auth.user.id } : { handled_at: null, handled_by: null })
    .eq('id', id);
  if (error) {
    const missing = /handled/i.test(error.message ?? '');
    return NextResponse.json(
      { error: missing ? 'Run sql/feedback-admin.sql in Supabase to turn this on.' : 'Could not save.' },
      { status: missing ? 400 : 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
