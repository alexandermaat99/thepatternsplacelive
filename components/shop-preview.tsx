'use client';

import Link from 'next/link';
import { ExternalLink, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FoundingDesignerBadge } from '@/components/marketplace/founding-designer-badge';
import { BioText } from '@/components/bio-text';
import { ProfileLinks } from '@/components/profile-links';

type PreviewProfile = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  links?: { url: string }[] | null;
  founding_designer?: boolean | null;
};

/**
 * "Your shop page": a live preview of the top of the public shop page on
 * computers (updates as soon as photo, bio or links are saved), and a simple
 * "Preview your shop page" button on phones.
 */
export function ShopPreview({ profile }: { profile: PreviewProfile }) {
  const href = `/marketplace/seller/${profile.username || profile.id}`;
  const name = profile.full_name || profile.username || 'You';

  return (
    <>
      {/* Phones: just a button */}
      <Link href={href} className="block lg:hidden">
        <Button variant="outline" className="w-full gap-2">
          <Eye className="h-4 w-4" />
          Preview your shop page
        </Button>
      </Link>

      {/* Computers: live preview */}
      <Card className="hidden lg:block">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Your shop page preview
            </span>
            <Link
              href={href}
              className="flex items-center gap-1 text-sm font-normal text-muted-foreground hover:text-foreground"
            >
              Open <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </CardTitle>
          <p className="text-sm text-muted-foreground">This is what shoppers see. It updates when you save changes.</p>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border bg-muted/30 p-6" aria-label="Shop page preview">
            <div className="flex items-start gap-5">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="h-20 w-20 flex-shrink-0 rounded-full border-2 border-gray-200 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full border-2 border-gray-200 bg-gradient-to-br from-rose-300 to-rose-500 text-2xl font-bold text-white">
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="break-words text-xl font-bold leading-tight [overflow-wrap:anywhere]">{profile.username ? `@${profile.username}` : name}</p>
                {profile.founding_designer && <FoundingDesignerBadge size="md" className="mt-1" />}
                {profile.full_name && profile.username && (
                  <p className="text-muted-foreground">{profile.full_name}</p>
                )}
                {profile.bio ? (
                  <BioText
                    text={profile.bio}
                    className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground"
                  />
                ) : (
                  <p className="mt-3 text-sm italic text-muted-foreground">No bio yet.</p>
                )}
                <ProfileLinks links={profile.links ?? []} className="mt-3" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
