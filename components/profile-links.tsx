import { ProfileLinkIcon } from '@/components/profile-link-icon';
import { cleanLinks, isOwnSite, linkKind, linkLabel } from '@/lib/profile-links';

/** A designer's links on their public shop page. */
export function ProfileLinks({ links, className }: { links: unknown; className?: string }) {
  // Re-validate on display too, so only plain http(s) links are ever rendered.
  const { links: safe } = cleanLinks(links);
  if (safe.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className ?? ''}`}>
      {safe.map(l => (
        <li key={l.url}>
          <a
            href={l.url}
            {...(isOwnSite(l.url) ? {} : { target: '_blank', rel: 'noopener noreferrer nofollow ugc' })}
            className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            <ProfileLinkIcon kind={linkKind(l.url)} className="h-4 w-4" />
            {linkLabel(l.url)}
          </a>
        </li>
      ))}
    </ul>
  );
}
