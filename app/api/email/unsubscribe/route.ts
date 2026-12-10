import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { verifyUnsubscribeToken } from '@/lib/buyer-emails';

/** POST { e, t }: stop review and update emails for this address. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.e === 'string' ? body.e.trim().toLowerCase() : '';
  const token = typeof body?.t === 'string' ? body.t : '';
  if (!email || !token || !verifyUnsubscribeToken(email, token)) {
    return NextResponse.json({ error: 'This link isn’t valid.' }, { status: 400 });
  }
  const { error } = await createServiceRoleClient()
    .from('email_opt_outs')
    .upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  return NextResponse.json({ success: true });
}
