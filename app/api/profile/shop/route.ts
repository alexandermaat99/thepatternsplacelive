import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';
import { sanitizeString } from '@/lib/security/input-validation';
import { cleanLinks } from '@/lib/profile-links';

const MAX_BIO = 500;
const MAX_NAME = 80;

/**
 * POST /api/profile/shop { username, full_name, bio, links }
 * Saves everything shown at the top of a designer's shop page in one go.
 */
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
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

  // Username
  if (typeof body.username !== 'string') return fail('Pick a username.');
  const username = body.username.trim().replace(/^@/, '').toLowerCase();
  if (username.length < 3) return fail('Username must be at least 3 characters.');
  if (username.length > 30) return fail('Username must be 30 characters or less.');
  if (!/^[a-z0-9_-]+$/.test(username)) {
    return fail('Username can only use letters, numbers, underscores and hyphens.');
  }
  const { data: taken } = await supabase
    .from('profiles')
    .select('id')
    .ilike('username', username)
    .neq('id', user.id)
    .limit(1);
  if (taken && taken.length > 0) return fail('That username is taken. Try another.', 409);

  // Name, bio, links
  const fullName =
    typeof body.full_name === 'string' ? sanitizeString(body.full_name.replace(/\s+/g, ' '), MAX_NAME) || null : null;
  if (typeof body.bio === 'string' && body.bio.trim().length > MAX_BIO) {
    return fail(`Bio must be ${MAX_BIO} characters or less.`);
  }
  const bio = typeof body.bio === 'string' ? sanitizeString(body.bio, MAX_BIO) || null : null;
  const { links, invalid } = cleanLinks(Array.isArray(body.links) ? body.links : []);
  if (invalid.length > 0) {
    return fail(`“${invalid[0]}” doesn’t look like a web link. Try something like instagram.com/yourname.`);
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ username, full_name: fullName, bio, links, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select('username, full_name, bio, links')
    .single();
  if (error) {
    if (error.code === '23505') return fail('That username is taken. Try another.', 409);
    console.error('Error saving shop profile:', error);
    return fail('Could not save your changes. Please try again.', 500);
  }
  return NextResponse.json({ success: true, profile: data });
}
