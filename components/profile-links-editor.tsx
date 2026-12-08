'use client';

import { useState } from 'react';
import { Check, Edit2, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProfileLinkIcon } from '@/components/profile-link-icon';
import { linkKind, linkLabel, MAX_PROFILE_LINKS, normalizeLinkUrl } from '@/lib/profile-links';

/** Edit the links shown on your shop page (website, Instagram, ...). */
export function ProfileLinksEditor({
  currentLinks,
  onSaved,
}: {
  currentLinks: { url: string }[];
  onSaved: () => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    setRows(currentLinks.length ? currentLinks.map(l => l.url) : ['']);
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    const filled = rows.map(r => r.trim()).filter(Boolean);
    const bad = filled.find(r => !normalizeLinkUrl(r));
    if (bad) {
      setError(`“${bad.slice(0, 60)}” doesn’t look like a web link. Try something like instagram.com/yourname.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/profile/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ links: filled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save your links.');
      await onSaved();
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your links.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <div className="flex-1 space-y-1">
          <Label className="text-sm font-medium">Links:</Label>
          {currentLinks.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {currentLinks.map(l => (
                <span
                  key={l.url}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-muted-foreground"
                >
                  <ProfileLinkIcon kind={linkKind(l.url)} className="h-3.5 w-3.5" />
                  {linkLabel(l.url)}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm italic text-muted-foreground">
              No links yet. Add your website, Instagram, YouTube and more to your shop page.
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={start} className="h-8 w-8 flex-shrink-0 p-0" aria-label="Edit links">
          <Edit2 className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">Links:</Label>
      {rows.map((value, i) => {
        const url = normalizeLinkUrl(value);
        return (
          <div key={i} className="flex items-center gap-2">
            <ProfileLinkIcon
              kind={url ? linkKind(url) : 'website'}
              className="h-4 w-4 flex-shrink-0 text-muted-foreground"
            />
            <Input
              value={value}
              onChange={e => {
                const next = [...rows];
                next[i] = e.target.value;
                setRows(next);
                setError(null);
              }}
              placeholder={i === 0 ? 'yourwebsite.com or instagram.com/yourname' : 'Another link'}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              maxLength={300}
              disabled={saving}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 flex-shrink-0 p-0"
              onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [''])}
              aria-label="Remove link"
              disabled={saving}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {rows.length < MAX_PROFILE_LINKS ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setRows([...rows, ''])} disabled={saving}>
            <Plus className="mr-1 h-4 w-4" /> Add a link
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Up to {MAX_PROFILE_LINKS} links</span>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
            Save links
          </Button>
        </div>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <p className="text-xs text-muted-foreground">These show on your public shop page.</p>
    </div>
  );
}
