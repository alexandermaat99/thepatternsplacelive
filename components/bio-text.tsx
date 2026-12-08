import { splitLinks } from '@/lib/profile-links';

/** Bio with any web addresses turned into links (opened in a new tab). */
export function BioText({ text, className }: { text: string; className?: string }) {
  return (
    <p className={className}>
      {splitLinks(text).map((part, i) =>
        part.url ? (
          <a
            key={i}
            href={part.url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="text-foreground underline underline-offset-2 hover:text-primary"
          >
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </p>
  );
}
