'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Cloudflare Turnstile (bot check) for the auth forms.
 *
 * Supabase Auth verifies the token when CAPTCHA protection is turned on in
 * Supabase (Auth -> Attack Protection). Once on, sign up, sign in and password
 * reset all require a token, so every form uses this.
 *
 * Until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set, this renders nothing and the
 * forms work exactly as before. Mostly invisible: only shows a challenge when
 * Cloudflare isn't sure ("interaction-only").
 */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('Turnstile failed to load'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/**
 * const captcha = useTurnstile();
 * ...render {captcha.widget} inside the form, pass captcha.token to Supabase
 * as captchaToken, and call captcha.reset() after each attempt (tokens are
 * single-use). captcha.ready is false while a token is still being issued.
 */
export function useTurnstile() {
  const enabled = !!TURNSTILE_SITE_KEY;
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile || widgetId.current) return;
        widgetId.current = window.turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: 'interaction-only',
          size: 'flexible',
          callback: (t: string) => setToken(t),
          'expired-callback': () => setToken(null),
          'error-callback': () => setToken(null),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [enabled]);

  const reset = useCallback(() => {
    if (!enabled) return;
    setToken(null);
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [enabled]);

  return {
    /** Pass to Supabase as captchaToken (undefined when CAPTCHA isn't set up). */
    token: enabled ? (token ?? undefined) : undefined,
    /** False while the check is still running (only when CAPTCHA is set up). */
    ready: !enabled || !!token,
    reset,
    widget: enabled ? <div ref={ref} className="min-h-0" /> : null,
  };
}
