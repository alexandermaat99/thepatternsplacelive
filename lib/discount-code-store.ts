/**
 * The shopper's discount code, remembered in the browser so a code from a
 * designer's link (?code=SPRING20) is still there at checkout.
 */
const KEY = 'discountCode';

export function getSavedDiscountCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveDiscountCode(code: string) {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing etc.: the code just isn't remembered.
  }
}

/** Remember ?code= from the current URL (designer share links). */
export function captureDiscountCodeFromUrl() {
  if (typeof window === 'undefined') return;
  const code = new URLSearchParams(window.location.search).get('code');
  if (code && /^[A-Za-z0-9_\- ]{3,24}$/.test(code)) {
    saveDiscountCode(code.trim().toUpperCase().replace(/\s+/g, ''));
  }
}
