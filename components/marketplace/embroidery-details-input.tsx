'use client';

import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  EMBROIDERY_FORMATS,
  EMBROIDERY_TECHNIQUES,
  formatLabel,
  sortFormats,
  type EmbroideryDetails,
  type EmbroideryUnit,
} from '@/lib/embroidery';

/** The formats offered as quick toggles (others can be detected from the zip). */
const QUICK_FORMATS = ['pes', 'dst', 'jef', 'exp', 'vp3', 'vip', 'hus', 'xxx', 'pcs', 'art', 'sew'];

const chip = (on: boolean) =>
  `inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
    on ? 'border-brand-line bg-brand-soft text-brand-deep' : 'hover:bg-muted'
  }`;

/** Listing details for machine embroidery designs (instead of fabric or yarn). */
export function EmbroideryDetailsInput({
  value,
  onChange,
  detectedFormats = [],
}: {
  value: EmbroideryDetails;
  onChange: (value: EmbroideryDetails) => void;
  /** Formats found inside uploaded zips; shown as already included. */
  detectedFormats?: string[];
}) {
  const set = (patch: Partial<EmbroideryDetails>) => onChange({ ...value, ...patch });
  const toggleFormat = (f: string) =>
    set({ formats: value.formats.includes(f) ? value.formats.filter(x => x !== f) : sortFormats([...value.formats, f]) });
  const formatsShown = sortFormats([...QUICK_FORMATS, ...value.formats]);
  const unitShort = value.unit;

  return (
    <div className="space-y-5 rounded-lg border p-4">
      <div>
        <p className="font-medium">Embroidery details</p>
        <p className="text-xs text-muted-foreground">
          Shoppers check these before buying: will it fit their hoop, and will it work on their machine?
        </p>
      </div>

      <div className="space-y-2">
        <Label>Machine formats included</Label>
        <div className="flex flex-wrap gap-2">
          {formatsShown.map(f => (
            <button
              key={f}
              type="button"
              onClick={() => toggleFormat(f)}
              className={chip(value.formats.includes(f))}
              aria-pressed={value.formats.includes(f)}
              title={EMBROIDERY_FORMATS[f]?.machines}
            >
              {formatLabel(f)}
            </button>
          ))}
        </div>
        {detectedFormats.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Found in your zip: {detectedFormats.map(formatLabel).join(', ')}. We’ve ticked these for you.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label>Design sizes</Label>
          <select
            aria-label="Unit"
            value={value.unit}
            onChange={e => set({ unit: e.target.value as EmbroideryUnit })}
            className="h-8 rounded-md border bg-transparent px-2 text-sm"
          >
            <option value="in">Inches</option>
            <option value="mm">Millimeters</option>
          </select>
        </div>
        {value.sizes.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              aria-label="Size name"
              value={s.label}
              maxLength={40}
              onChange={e => set({ sizes: value.sizes.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })}
              placeholder={i === 0 ? 'e.g. 4×4 hoop' : 'e.g. 5×7 hoop'}
              className="min-w-0 flex-1"
            />
            <Input
              aria-label={`Width (${unitShort})`}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={s.width || ''}
              onChange={e => set({ sizes: value.sizes.map((x, j) => (j === i ? { ...x, width: Number(e.target.value) } : x)) })}
              placeholder="W"
              className="w-20"
            />
            <span className="text-muted-foreground">×</span>
            <Input
              aria-label={`Height (${unitShort})`}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={s.height || ''}
              onChange={e => set({ sizes: value.sizes.map((x, j) => (j === i ? { ...x, height: Number(e.target.value) } : x)) })}
              placeholder="H"
              className="w-20"
            />
            <span className="w-7 text-xs text-muted-foreground">{unitShort}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 flex-shrink-0 p-0"
              aria-label="Remove size"
              onClick={() =>
                set({ sizes: value.sizes.length > 1 ? value.sizes.filter((_, j) => j !== i) : [{ label: '', width: 0, height: 0 }] })
              }
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}
        {value.sizes.length < 12 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => set({ sizes: [...value.sizes, { label: '', width: 0, height: 0 }] })}
          >
            <Plus className="mr-1 h-4 w-4" /> Add a size
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="emb-stitches">Stitch count (optional)</Label>
          <Input
            id="emb-stitches"
            type="number"
            inputMode="numeric"
            min={0}
            value={value.stitches ?? ''}
            onChange={e => set({ stitches: e.target.value ? Number(e.target.value) : null })}
            placeholder="e.g. 12450"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="emb-colors">Thread colors (optional)</Label>
          <Input
            id="emb-colors"
            type="number"
            inputMode="numeric"
            min={0}
            value={value.colors ?? ''}
            onChange={e => set({ colors: e.target.value ? Number(e.target.value) : null })}
            placeholder="e.g. 6"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Type of design (optional)</Label>
        <div className="flex flex-wrap gap-2">
          {EMBROIDERY_TECHNIQUES.map(t => {
            const on = value.techniques.includes(t.value);
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={on}
                className={chip(on)}
                onClick={() =>
                  set({ techniques: on ? value.techniques.filter(x => x !== t.value) : [...value.techniques, t.value] })
                }
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
