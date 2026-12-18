/**
 * Catch common email domain typos ("gnail.com", "yahoo.con") at sign-up, so
 * people don't create an account whose confirmation email never arrives.
 * Only suggests; never changes what the person typed on its own.
 */
const COMMON_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'aol.com',
  'live.com',
  'msn.com',
  'me.com',
  'mac.com',
  'comcast.net',
  'protonmail.com',
  'proton.me',
  'ymail.com',
  'googlemail.com',
  'hotmail.co.uk',
  'yahoo.co.uk',
  'btinternet.com',
  'sbcglobal.net',
  'att.net',
  'verizon.net',
];
const COMMON = new Set(COMMON_DOMAINS);
/** Real providers that sit close to a common one ("mail.com" vs "gmail.com"). */
const ALSO_REAL = new Set([
  'mail.com', 'email.com', 'gmx.com', 'gmx.net', 'gmx.de', 'aim.com', 'live.ca', 'live.co.uk',
  'outlook.co.uk', 'yahoo.ca', 'yahoo.fr', 'yahoo.de', 'hotmail.ca', 'hotmail.fr', 'rocketmail.com',
  'cox.net', 'charter.net', 'earthlink.net', 'shaw.ca', 'rogers.com', 'sky.com', 'web.de', 'qq.com',
  'naver.com', 'yandex.com', 'zoho.com', 'hey.com', 'fastmail.com', 'pm.me', 'tutanota.com',
  'optonline.net', 'frontier.com', 'windstream.net', 'telus.net', 'bigpond.com', 'orange.fr',
]);

/** Edit distance, counting a swap of two neighbouring letters as one edit. */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** "jane@gnail.com" -> "jane@gmail.com"; null when it looks fine. */
export function suggestEmailFix(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.lastIndexOf('@');
  if (at < 1) return null;
  const local = email.trim().slice(0, at);
  const domain = trimmed.slice(at + 1);
  if (!domain.includes('.') || COMMON.has(domain) || ALSO_REAL.has(domain)) return null;

  // "gmail.con", "gmail.cm", "gmail.co" -> ".com" for the big providers.
  const dot = domain.lastIndexOf('.');
  const name = domain.slice(0, dot);
  const tld = domain.slice(dot + 1);
  if (['con', 'cm', 'om', 'comm', 'cpm', 'vom', 'xom', 'co', 'cim', 'clm'].includes(tld)) {
    const withCom = `${name}.com`;
    if (COMMON.has(withCom)) return `${local}@${withCom}`;
  }

  let best: string | null = null;
  let bestDist = Infinity;
  for (const candidate of COMMON_DOMAINS) {
    const dist = distance(domain, candidate);
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }
  // One or two slips on a well-known domain; longer domains get more leeway.
  const limit = domain.length >= 9 ? 2 : 1;
  return best && bestDist > 0 && bestDist <= limit ? `${local}@${best}` : null;
}
