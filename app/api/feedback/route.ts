import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { alertAdmin } from '@/lib/admin-alert';
import { COMPANY_INFO } from '@/lib/company-info';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';
import { sanitizeString } from '@/lib/security/input-validation';

const MAX_MESSAGE_LENGTH = 2000;
const MAX_URL_LENGTH = 2048;
const MAX_USER_AGENT_LENGTH = 500;
const MAX_EMAIL_LENGTH = 254;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    // Rate limiting - use a more lenient limit for feedback
    const identifier = getClientIdentifier(request);
    const rateLimitResult = rateLimit(identifier, {
      windowMs: 60 * 60 * 1000, // 1 hour
      maxRequests: 20, // 20 feedback submissions per hour (more lenient for testing/feedback)
    });
    if (!rateLimitResult.success) {
      const resetTime = new Date(rateLimitResult.reset);
      const minutesUntilReset = Math.ceil((rateLimitResult.reset - Date.now()) / (60 * 1000));
      return NextResponse.json(
        {
          error: `Too many requests. Please try again in ${minutesUntilReset} minute${minutesUntilReset !== 1 ? 's' : ''}.`,
          resetTime: resetTime.toISOString(),
          minutesUntilReset,
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': resetTime.toISOString(),
          },
        }
      );
    }

    // Validate content type
    const contentType = request.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 400 });
    }

    const body = await request.json();
    const { message, email, page_url, user_agent } = body;

    // Validate message
    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const trimmedMessage = message.trim();
    if (trimmedMessage.length === 0) {
      return NextResponse.json({ error: 'Message cannot be empty' }, { status: 400 });
    }

    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Message must be ${MAX_MESSAGE_LENGTH} characters or less` },
        { status: 400 }
      );
    }

    // Sanitize message
    const sanitizedMessage = sanitizeString(trimmedMessage, MAX_MESSAGE_LENGTH);
    if (!sanitizedMessage || sanitizedMessage.length === 0) {
      return NextResponse.json({ error: 'Message contains invalid content' }, { status: 400 });
    }

    // Validate and sanitize optional fields
    let sanitizedEmail: string | null = null;
    if (email && typeof email === 'string') {
      const trimmedEmail = email.trim();
      if (trimmedEmail.length > 0) {
        if (trimmedEmail.length > MAX_EMAIL_LENGTH) {
          return NextResponse.json({ error: 'Email is too long' }, { status: 400 });
        }
        if (!EMAIL_REGEX.test(trimmedEmail)) {
          return NextResponse.json({ error: 'Email is invalid' }, { status: 400 });
        }
        sanitizedEmail = sanitizeString(trimmedEmail, MAX_EMAIL_LENGTH) || null;
      }
    }

    let sanitizedPageUrl: string | null = null;
    if (page_url && typeof page_url === 'string') {
      const trimmedUrl = page_url.trim();
      if (trimmedUrl.length > 0 && trimmedUrl.length <= MAX_URL_LENGTH) {
        sanitizedPageUrl = sanitizeString(trimmedUrl, MAX_URL_LENGTH) || null;
      }
    }

    let sanitizedUserAgent: string | null = null;
    if (user_agent && typeof user_agent === 'string') {
      const trimmedUserAgent = user_agent.trim();
      if (trimmedUserAgent.length > 0 && trimmedUserAgent.length <= MAX_USER_AGENT_LENGTH) {
        sanitizedUserAgent = sanitizeString(trimmedUserAgent, MAX_USER_AGENT_LENGTH) || null;
      }
    }

    // Get user (optional - feedback can be anonymous)
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // If user is logged in, fetch their username (non-blocking - if it fails, just continue without username)
    let username: string | null = null;
    if (user?.id) {
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', user.id)
          .single();

        if (profile?.username) {
          // Sanitize username (should already be safe, but just in case)
          username = sanitizeString(profile.username, 30) || null;
        }
      } catch (error) {
        // If username fetch fails, just continue without it (non-critical)
        console.warn('Failed to fetch username for feedback:', error);
      }
    }

    // Insert feedback. Written by the server (service role) so the table
    // doesn't need to be writable or readable by the public.
    const service = createServiceRoleClient();
    const row = {
      user_id: user?.id || null,
      username: username,
      message: sanitizedMessage,
      email: sanitizedEmail,
      page_url: sanitizedPageUrl,
      user_agent: sanitizedUserAgent,
    };
    let { data: feedback, error: insertError } = await service.from('feedback').insert(row).select('id').single();
    if (insertError && /email/i.test(insertError.message ?? '')) {
      // The email column hasn't been created yet (sql/feedback-admin.sql): save without it.
      const { email: _omit, ...withoutEmail } = row;
      void _omit;
      ({ data: feedback, error: insertError } = await service.from('feedback').insert(withoutEmail).select('id').single());
    }

    if (insertError || !feedback) {
      console.error('Error inserting feedback:', insertError);
      return NextResponse.json(
        { error: 'Sorry, we couldn\'t send your feedback. Please try again in a moment.' },
        { status: 500 }
      );
    }

    // Let the team know right away.
    await alertAdmin(
      `New feedback${username ? ` from @${username}` : ''}`,
      `${sanitizedMessage}\n\n${sanitizedEmail ? `Reply to: ${sanitizedEmail}\n` : ''}${user?.email && user.email !== sanitizedEmail ? `Account email: ${user.email}\n` : ''}Page: ${sanitizedPageUrl ?? 'unknown'}\n\nAll feedback: ${COMPANY_INFO.urls.website}/admin/feedback`
    );

    return NextResponse.json({
      success: true,
      id: feedback.id,
    });
  } catch (error) {
    console.error('Error in POST /api/feedback:', error);
    return NextResponse.json(
      { error: 'An error occurred while submitting feedback' },
      { status: 500 }
    );
  }
}
