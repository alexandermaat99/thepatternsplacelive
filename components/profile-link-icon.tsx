import { Facebook, Globe, Instagram, Music2, Pin, ShoppingBag, Youtube, Scissors } from 'lucide-react';
import type { LinkKind } from '@/lib/profile-links';

/** Icon for a profile link (TikTok uses a music note; Ravelry, yarn-ish scissors). */
export function ProfileLinkIcon({ kind, className }: { kind: LinkKind; className?: string }) {
  const Icon = {
    instagram: Instagram,
    tiktok: Music2,
    youtube: Youtube,
    pinterest: Pin,
    facebook: Facebook,
    etsy: ShoppingBag,
    ravelry: Scissors,
    website: Globe,
  }[kind];
  return <Icon className={className} aria-hidden="true" />;
}
