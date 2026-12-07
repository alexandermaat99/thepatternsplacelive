import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  // A sign-up spam bot (Dec 2026) sends a malformed user agent that starts with
  // a literal quote mark ("Mozilla/5.0 ...). No real browser does that.
  if (request.headers.get('user-agent')?.startsWith('"')) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const url = request.nextUrl.clone();
  const protocol =
    request.headers.get('x-forwarded-proto') || (url.protocol === 'https:' ? 'https' : 'http');

  // Only apply redirects in production. Do NOT redirect www <-> non-www here:
  // Vercel does that. If we also redirect we get "redirected you too many times".
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    // Redirect HTTP to HTTPS only
    if (protocol === 'http') {
      url.protocol = 'https:';
      return NextResponse.redirect(url, 301);
    }
  }

  // Safety net for auth email links: if a redirect target isn't in Supabase's
  // Redirect URLs allow-list, Supabase sends the user to the Site URL (our
  // homepage) with the auth params attached. Forward those to /auth/confirm
  // so the user still gets signed in instead of landing on a plain homepage.
  if (
    url.pathname === '/' &&
    (url.searchParams.has('code') ||
      url.searchParams.has('token_hash') ||
      url.searchParams.has('error_description'))
  ) {
    url.pathname = '/auth/confirm';
    return NextResponse.redirect(url);
  }

  // Update Supabase session (this handles auth)
  const sessionResponse = await updateSession(request);

  // CRITICAL: Create a new response to ensure headers are properly set
  // updateSession may create new response objects when cookies are set
  const response = NextResponse.next({
    request,
  });

  // Copy cookies from sessionResponse to our new response
  sessionResponse.cookies.getAll().forEach(cookie => {
    response.cookies.set(cookie.name, cookie.value, {
      path: cookie.path,
      domain: cookie.domain,
      sameSite: cookie.sameSite as any,
      secure: cookie.secure,
      httpOnly: cookie.httpOnly,
      expires: cookie.expires,
      maxAge: cookie.maxAge,
    });
  });

  // Apply security headers
  // Content Security Policy - Stripe Connect + Google Analytics/GTM/Ads
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://js.stripe.com https://connect.stripe.com https://connect-js.stripe.com https://b.stripecdn.com https://hooks.stripe.com https://va.vercel-scripts.com https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https: blob:",
    "worker-src 'self' blob:",
    "connect-src 'self' https://*.supabase.co https://*.supabase.in https://api.stripe.com https://connect-js.stripe.com https://connect.stripe.com https://js.stripe.com https://hooks.stripe.com https://b.stripecdn.com https://www.google-analytics.com https://www.googletagmanager.com https://www.google.com https://vitals.vercel-insights.com https://*.google-analytics.com https://*.analytics.google.com https://analytics.google.com https://*.googletagmanager.com https://*.g.doubleclick.net https://ad.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://challenges.cloudflare.com",
    "frame-src 'self' https://www.googletagmanager.com https://js.stripe.com https://hooks.stripe.com https://connect.stripe.com https://connect-js.stripe.com https://td.doubleclick.net https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    'upgrade-insecure-requests',
  ].join('; ');

  // Set security headers
  response.headers.set('X-DNS-Prefetch-Control', 'on');
  response.headers.set(
    'Strict-Transport-Security',
    isProduction ? 'max-age=31536000; includeSubDomains; preload' : 'max-age=0'
  );
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Content-Security-Policy', cspDirectives);

  // Debug: Verify CSP is being set (remove after confirming it works)
  if (process.env.NODE_ENV === 'production') {
    console.log('[PROXY] Setting CSP with connect-js.stripe.com');
  }

  // Remove server information
  response.headers.delete('X-Powered-By');
  response.headers.delete('Server');

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
