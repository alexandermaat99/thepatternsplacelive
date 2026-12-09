'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, Eye, Loader2, Pencil, Plus, Share2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AvatarUpload } from '@/components/avatar-upload';
import { BioText } from '@/components/bio-text';
import { ProfileLinks } from '@/components/profile-links';
import { ProfileLinkIcon } from '@/components/profile-link-icon';
import { FoundingDesignerBadge } from '@/components/marketplace/founding-designer-badge';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/contexts/toast-context';
import { linkKind, MAX_PROFILE_LINKS, normalizeLinkUrl } from '@/lib/profile-links';

type ShopProfile = {
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  links?: { url: string }[] | null;
  founding_designer?: boolean | null;
};

const MAX_BIO = 500;

/**
 * "Your shop page": the top of the public shop page exactly as shoppers see
 * it, with one Edit button that makes the photo, username, name, bio and
 * links editable in place.
 */
export function ShopCard({
  userId,
  profile,
  initials,
  onAvatarChange,
  onSaved,
}: {
  userId: string;
  profile: ShopProfile;
  initials: string;
  onAvatarChange: (url: string | null) => Promise<void> | void;
  onSaved: () => Promise<void> | void;
}) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [links, setLinks] = useState<string[]>(['']);
  const [patternCount, setPatternCount] = useState<number | null>(null);

  const href = `/marketplace/seller/${profile.username || userId}`;
  const displayName = profile.full_name || profile.username || 'Your shop';

  useEffect(() => {
    createClient()
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_active', true)
      .then(({ count }) => setPatternCount(count ?? 0));
  }, [userId]);

  const startEditing = () => {
    setUsername(profile.username ?? '');
    setName(profile.full_name ?? '');
    setBio(profile.bio ?? '');
    setLinks(profile.links?.length ? profile.links.map(l => l.url) : ['']);
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    const filled = links.map(l => l.trim()).filter(Boolean);
    const bad = filled.find(l => !normalizeLinkUrl(l));
    if (bad) {
      setError(`“${bad.slice(0, 60)}” doesn’t look like a web link. Try something like instagram.com/yourname.`);
      return;
    }
    if (bio.trim().length > MAX_BIO) {
      setError(`Bio must be ${MAX_BIO} characters or less.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/profile/shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, full_name: name, bio, links: filled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save your changes.');
      await onSaved();
      setEditing(false);
      showToast('Your shop page is updated.', 'success');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your changes.');
    } finally {
      setSaving(false);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}${href}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Shop link copied.', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  return (
    <Card>
      <CardContent className="space-y-5 p-5 sm:p-6">
        {/* Header row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Your shop page</h2>
          {!editing && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={startEditing} className="gap-1.5">
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              <Button variant="outline" size="sm" onClick={share} className="gap-1.5" aria-label="Copy shop link">
                <Share2 className="h-4 w-4" />
                <span className="hidden sm:inline">Share</span>
              </Button>
              <Link href={href}>
                <Button size="sm" className="gap-1.5">
                  <ExternalLink className="h-4 w-4" /> Open
                </Button>
              </Link>
            </div>
          )}
        </div>
        {/* The shop header, as shoppers see it (or editable) */}
        <div className="relative mt-2 rounded-xl border bg-muted/30 p-5 pt-7 sm:p-6 sm:pt-8">
          {/* Stitched "woven label" tag, same style as the homepage tags */}
          <div className="absolute -top-3.5 left-4 -rotate-2 rounded-md bg-rose-400 p-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow-md">
            <span className="flex items-center gap-1.5 rounded-sm border border-dashed border-white/70 px-2 py-0.5">
              {editing ? (
                <>
                  <Pencil className="h-3 w-3" aria-hidden="true" /> Editing
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" aria-hidden="true" /> What shoppers see
                </>
              )}
            </span>
          </div>
          {editing ? (
            <div className="space-y-5">
              <AvatarUpload
                currentAvatarUrl={profile.avatar_url}
                userId={userId}
                userInitials={initials}
                onUploadComplete={onAvatarChange}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="shop-username">Username</Label>
                  <div className="flex items-center rounded-md border bg-background focus-within:ring-1 focus-within:ring-ring">
                    <span className="pl-3 text-muted-foreground">@</span>
                    <Input
                      id="shop-username"
                      value={username}
                      onChange={e => setUsername(e.target.value.replace(/^@/, ''))}
                      className="border-0 pl-1 focus-visible:ring-0"
                      autoCapitalize="none"
                      autoCorrect="off"
                      maxLength={30}
                      disabled={saving}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">Your shop link: …/marketplace/seller/{username || 'username'}</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shop-name">Name (optional)</Label>
                  <Input
                    id="shop-name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Your name or studio name"
                    maxLength={80}
                    disabled={saving}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shop-bio">Bio</Label>
                <Textarea
                  id="shop-bio"
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  placeholder="Tell shoppers about you, your style, or what makes your patterns special."
                  rows={4}
                  className="resize-none bg-background"
                  disabled={saving}
                />
                <p className={`text-xs ${bio.length > MAX_BIO ? 'text-red-500' : 'text-muted-foreground'}`}>
                  {bio.length} / {MAX_BIO}
                </p>
              </div>
              <div className="space-y-2">
                <Label>Links</Label>
                {links.map((value, i) => {
                  const url = normalizeLinkUrl(value);
                  return (
                    <div key={i} className="flex items-center gap-2">
                      <ProfileLinkIcon
                        kind={url ? linkKind(url) : 'website'}
                        className="h-4 w-4 flex-shrink-0 text-muted-foreground"
                      />
                      <Input
                        value={value}
                        onChange={e => setLinks(links.map((l, j) => (j === i ? e.target.value : l)))}
                        placeholder={i === 0 ? 'yourwebsite.com or instagram.com/yourname' : 'Another link'}
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        maxLength={300}
                        className="bg-background"
                        disabled={saving}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 flex-shrink-0 p-0"
                        onClick={() => setLinks(links.length > 1 ? links.filter((_, j) => j !== i) : [''])}
                        aria-label="Remove link"
                        disabled={saving}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
                {links.length < MAX_PROFILE_LINKS && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setLinks([...links, ''])} disabled={saving}>
                    <Plus className="mr-1 h-4 w-4" /> Add a link
                  </Button>
                )}
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button onClick={save} disabled={saving} className="gap-1.5">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save changes
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="h-24 w-24 flex-shrink-0 rounded-full border-2 border-gray-200 object-cover"
                />
              ) : (
                <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-full border-2 border-gray-200 bg-gradient-to-br from-rose-300 to-rose-500 text-3xl font-bold text-white">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-2xl font-bold leading-tight [overflow-wrap:anywhere] sm:text-3xl">
                  {profile.username ? `@${profile.username}` : displayName}
                </p>
                {profile.founding_designer && <FoundingDesignerBadge size="md" className="mt-2" />}
                {profile.full_name && profile.username && (
                  <p className="mt-1 text-lg text-muted-foreground">{profile.full_name}</p>
                )}
                {patternCount !== null && (
                  <p className="mt-2 text-muted-foreground">
                    {patternCount} {patternCount === 1 ? 'pattern' : 'patterns'} available
                  </p>
                )}
                {profile.bio ? (
                  <BioText
                    text={profile.bio}
                    className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground"
                  />
                ) : (
                  <p className="mt-3 text-sm italic text-muted-foreground">
                    No bio yet. Tap Edit to tell shoppers about you.
                  </p>
                )}
                <ProfileLinks links={profile.links ?? []} className="mt-3" />
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
