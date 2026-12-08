import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';
import { cleanLinks, MAX_PROFILE_LINKS } from '@/lib/profile-links';

/** POST /api/profile/links { links: string[] } - save the signed-in user's profile links. */
export async function POST(request: NextRequest) {
  const limit = rateLimit(getClientIdentifier(request), RATE_LIMITS.STANDARD);
  if (!limit.success) {
    return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.links) || body.links.length > MAX_PROFILE_LINKS * 2) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const { links, invalid } = cleanLinks(body.links);
  if (invalid.length > 0) {
    return NextResponse.json(
      { error: `“${invalid[0]}” doesn’t look like a web link. Try something like instagram.com/yourname.` },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ links, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select('links')
    .single();
  if (error) {
    console.error('Error saving profile links:', error);
    return NextResponse.json({ error: 'Could not save your links. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ success: true, links: data.links });
}
