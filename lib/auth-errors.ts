/**
 * Supabase Auth's error messages are technical ("Invalid login credentials").
 * Turn the common ones into something a person can act on.
 */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('captcha')) {
    return "We couldn't confirm you're not a bot. Please refresh the page and try again. If you use an ad blocker, allowing this site can help.";
  }
  if (m.includes('invalid login credentials') || m.includes('invalid_credentials')) {
    return "That email and password don't match. Try again or reset your password.";
  }
  if (m.includes('email not confirmed')) {
    return 'Please confirm your email first. Check your inbox (and spam folder) for the link we sent you.';
  }
  if (m.includes('rate limit') || m.includes('too many requests')) {
    return 'Too many tries in a short time. Please wait a minute and try again.';
  }
  return message;
}
