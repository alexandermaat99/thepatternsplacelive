import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { sendPendingUpdateNotices, sendReviewRequests } from '@/lib/daily-emails';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/cron/daily: run by Vercel Cron once a day (see vercel.json).
 * Vercel sends "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET
 * set, nothing runs.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const service = createServiceRoleClient();
  const result: Record<string, unknown> = {};
  try {
    result.reviewRequests = await sendReviewRequests(service);
  } catch (e) {
    result.reviewRequests = { error: e instanceof Error ? e.message : String(e) };
  }
  try {
    result.updateNotices = await sendPendingUpdateNotices(service);
  } catch (e) {
    result.updateNotices = { error: e instanceof Error ? e.message : String(e) };
  }
  console.log('Daily emails:', JSON.stringify(result));
  return NextResponse.json(result);
}
