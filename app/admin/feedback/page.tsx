import Link from 'next/link';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { FeedbackHandledButton } from '@/components/admin/feedback-handled-button';

export const metadata = { title: 'Feedback', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Row = {
  id: string;
  created_at: string;
  message: string;
  username: string | null;
  user_id: string | null;
  email?: string | null;
  page_url: string | null;
  user_agent: string | null;
  handled_at?: string | null;
};

function device(ua: string | null): string {
  if (!ua) return '';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [browser, os].filter(Boolean).join(' on ');
}

function pagePath(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
}

/** Admin inbox for messages sent through the pink feedback bubble. (Admin layout checks access.) */
export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const showHandled = show === 'all';
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(500);
  const all = (data ?? []) as Row[];
  const canMark = all.length === 0 || 'handled_at' in all[0];
  const open = all.filter(r => !r.handled_at);
  const rows = showHandled ? all : open;

  // Account emails for signed-in senders (so you can reply even if they left none).
  const userIds = [...new Set(rows.map(r => r.user_id).filter((x): x is string => !!x))];
  const accountEmails = new Map<string, string>();
  await Promise.all(
    userIds.map(async id => {
      const { data: u } = await supabase.auth.admin.getUserById(id);
      if (u?.user?.email) accountEmails.set(id, u.user.email);
    })
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Feedback</h1>
        <p className="text-muted-foreground mt-1">
          Messages sent through the pink feedback bubble. New messages are also emailed to you.
        </p>
      </div>

      {!canMark && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          Run <code>sql/feedback-admin.sql</code>{' '}in Supabase to save senders&apos; emails and turn on
          &quot;Mark handled&quot;.
        </p>
      )}

      <div className="flex items-center gap-4 text-sm">
        <Link href="/admin/feedback" className={showHandled ? 'text-muted-foreground hover:underline' : 'font-semibold'}>
          New ({open.length})
        </Link>
        <Link href="/admin/feedback?show=all" className={showHandled ? 'font-semibold' : 'text-muted-foreground hover:underline'}>
          All ({all.length})
        </Link>
      </div>

      {error ? (
        <p className="text-sm text-destructive">Couldn&apos;t load feedback ({error.message}).</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{showHandled ? 'No feedback yet.' : 'No new feedback.'}</p>
      ) : (
        <div className="divide-y rounded-lg border">
          {rows.map(r => {
            const replyTo = r.email || (r.user_id ? accountEmails.get(r.user_id) : null) || null;
            const path = pagePath(r.page_url);
            return (
              <div key={r.id} className={`space-y-2 p-4 ${r.handled_at ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    {r.username ? (
                      <Link href={`/marketplace/seller/${encodeURIComponent(r.username)}`} className="font-medium text-foreground hover:underline">
                        @{r.username}
                      </Link>
                    ) : (
                      <span className="font-medium text-foreground">{r.user_id ? 'Signed-in user' : 'Visitor (not signed in)'}</span>
                    )}
                    {' · '}
                    {new Date(r.created_at).toLocaleString()}
                    {r.handled_at && ` · handled ${new Date(r.handled_at).toLocaleDateString()}`}
                  </p>
                  {canMark && <FeedbackHandledButton id={r.id} handled={!!r.handled_at} />}
                </div>
                <p className="whitespace-pre-wrap">{r.message}</p>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {replyTo && (
                    <a
                      href={`mailto:${replyTo}?subject=${encodeURIComponent('Re: your feedback on The Pattern\'s Place')}`}
                      className="font-medium text-foreground underline underline-offset-4"
                    >
                      Reply to {replyTo}
                    </a>
                  )}
                  {path && (
                    <span>
                      Sent from{' '}
                      <a href={r.page_url!} className="underline underline-offset-4" target="_blank" rel="noopener noreferrer">
                        {path}
                      </a>
                    </span>
                  )}
                  {device(r.user_agent) && <span>{device(r.user_agent)}</span>}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
