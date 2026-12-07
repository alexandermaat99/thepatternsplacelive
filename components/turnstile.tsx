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
 * ...render {captcha.widget} inside the form, pass `await captcha.getToken()`
 * to Supabase as captchaToken, and call captcha.reset()
 * after each attempt (tokens are single-use).
 */
export function useTurnstile() {
  const enabled = !!TURNSTILE_SITE_KEY;
  // Callback ref: the container can appear later (e.g. inside a dialog that
  // only renders when open), and the widget must be created when it does.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  // Only take up space when Cloudflare actually shows the "Verify you are
  // human" box; otherwise the check runs invisibly and the form looks normal.
  const [interactive, setInteractive] = useState(false);
  const widgetId = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const waiters = useRef<((t: string | null) => void)[]>([]);
  const publish = useCallback((t: string | null) => {
    tokenRef.current = t;
    setToken(t);
    if (t) {
      waiters.current.forEach(w => w(t));
      waiters.current = [];
    }
  }, []);

  useEffect(() => {
    if (!enabled || !container) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !window.turnstile || widgetId.current) return;
        widgetId.current = window.turnstile.render(container, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: 'interaction-only',
          size: 'flexible',
          callback: (t: string) => publish(t),
          'expired-callback': () => publish(null),
          'error-callback': () => publish(null),
          'before-interactive-callback': () => setInteractive(true),
          'after-interactive-callback': () => setInteractive(false),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
      publish(null);
      setInteractive(false);
    };
  }, [enabled, container, publish]);

  const reset = useCallback(() => {
    if (!enabled) return;
    publish(null);
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [enabled, publish]);

  /**
   * The current token, waiting up to `maxWaitMs` if one is still being issued.
   * Never blocks a submit: if the check is blocked (ad blocker) or still busy,
   * resolves undefined and Supabase decides (it only rejects when CAPTCHA is on).
   */
  const getToken = useCallback(
    (maxWaitMs = 4000): Promise<string | undefined> => {
      if (!enabled) return Promise.resolve(undefined);
      if (tokenRef.current) return Promise.resolve(tokenRef.current);
      return new Promise(resolve => {
        const timer = setTimeout(() => {
          waiters.current = waiters.current.filter(w => w !== done);
          resolve(undefined);
        }, maxWaitMs);
        const done = (t: string | null) => {
          clearTimeout(timer);
          resolve(t ?? undefined);
        };
        waiters.current.push(done);
      });
    },
    [enabled]
  );

  return {
    /** Pass to Supabase as captchaToken (undefined when CAPTCHA isn't set up). */
    token: enabled ? (token ?? undefined) : undefined,
    getToken,
    reset,
    // Out of the layout (so no empty gap) until the box is shown, then full
    // width with rounded corners to match the form fields.
    widget: enabled ? (
      <div
        ref={setContainer}
        className={interactive ? 'w-full overflow-hidden rounded-md' : 'pointer-events-none absolute h-0 w-0 overflow-hidden'}
      />
    ) : null,
  };
}

