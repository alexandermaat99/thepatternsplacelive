'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  CRAFT_LABELS,
  EMPTY_YARN_REQUIREMENTS,
  YARN_WEIGHTS,
  type Craft,
  type YarnRequirements,
  type YarnUnit,
  type YarnWeight,
} from '@/lib/yarn-requirements';

/**
 * "Yarn needed" fields for a knitting or crochet listing: copy from the
 * pattern's materials list. Optional; `null` = not filled in.
 */
export function YarnRequirementsInput({
  craft,
  value,
  onChange,
}: {
  craft: Craft;
  value: YarnRequirements | null;
  onChange: (value: YarnRequirements | null) => void;
}) {
  const enabled = value !== null;
  const v = value ?? EMPTY_YARN_REQUIREMENTS;
  const set = (patch: Partial<YarnRequirements>) => onChange({ ...v, ...patch });
  const isCrochet = craft === 'crochet';
  const unitShort = v.unit === 'meters' ? 'm' : 'yd';

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-1"
          checked={enabled}
          onChange={e => onChange(e.target.checked ? EMPTY_YARN_REQUIREMENTS : null)}
        />
        <span>
          <span className="font-medium">Yarn needed</span>{' '}
          <span className="text-xs text-muted-foreground">(recommended)</span>
          <span className="block text-xs text-muted-foreground">
            Copy it from your pattern&apos;s materials list. Buyers see it on your listing, so they
            know whether the yarn they have will work.
          </span>
        </span>
      </label>

      {enabled && (
        <div className="space-y-4 pl-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="yarn-weight">Yarn weight</Label>
              <select
                id="yarn-weight"
                value={v.weight}
                onChange={e => set({ weight: e.target.value as YarnWeight })}
                className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              >
                {YARN_WEIGHTS.map(w => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="yarn-tool">{isCrochet ? 'Hook size' : 'Needle size'}</Label>
              <Input
                id="yarn-tool"
                value={v.toolSize}
                maxLength={60}
                onChange={e => set({ toolSize: e.target.value })}
                placeholder={isCrochet ? 'e.g. US H-8 / 5 mm' : 'e.g. US 7 / 4.5 mm'}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="yarn-gauge">Gauge</Label>
            <Input
              id="yarn-gauge"
              value={v.gauge}
              maxLength={120}
              onChange={e => set({ gauge: e.target.value })}
              placeholder={
                isCrochet
                  ? 'e.g. 14 sc × 16 rows = 4 in'
                  : 'e.g. 20 sts × 28 rows = 4 in in stockinette'
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="yarn-suggested">Suggested yarn</Label>
            <Input
              id="yarn-suggested"
              value={v.suggested}
              maxLength={200}
              onChange={e => set({ suggested: e.target.value })}
              placeholder="e.g. Any smooth merino, or Malabrigo Rios"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Yarn amount by size</Label>
              <select
                aria-label="Unit"
                value={v.unit}
                onChange={e => set({ unit: e.target.value as YarnUnit })}
                className="h-8 rounded-md border bg-transparent px-2 text-sm"
              >
                <option value="yards">Yards</option>
                <option value="meters">Meters</option>
              </select>
            </div>
            {v.sizes.map((size, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={size.label}
                  maxLength={40}
                  placeholder="Size, e.g. S–M"
                  onChange={e => {
                    const sizes = [...v.sizes];
                    sizes[i] = { ...size, label: e.target.value };
                    set({ sizes });
                  }}
                  className="flex-1"
                  aria-label={`Size ${i + 1}`}
                />
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={size.amount || ''}
                  placeholder="Amount"
                  onChange={e => {
                    const sizes = [...v.sizes];
                    sizes[i] = { ...size, amount: parseInt(e.target.value, 10) || 0 };
                    set({ sizes });
                  }}
                  className="w-28"
                  aria-label={`Yarn for size ${i + 1}`}
                />
                <span className="w-5 text-sm text-muted-foreground">{unitShort}</span>
                {v.sizes.length > 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remove size"
                    onClick={() => set({ sizes: v.sizes.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {v.sizes.length < 12 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => set({ sizes: [...v.sizes, { label: '', amount: 0 }] })}
              >
                <Plus className="h-4 w-4 mr-1" /> Add size
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** "What kind of pattern is this?" picker for the sell and edit forms. */
export function CraftPicker({ value, onChange }: { value: Craft; onChange: (c: Craft) => void }) {
  const options: Craft[] = ['sewing', 'knitting', 'crochet', 'embroidery'];
  return (
    <div className="space-y-1">
      <Label>Pattern type</Label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Pattern type">
        {options.map(c => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            onClick={() => onChange(c)}
            className={`h-9 rounded-md border text-sm transition-colors ${
              value === c ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent'
            }`}
          >
            {CRAFT_LABELS[c]}
          </button>
        ))}
      </div>
    </div>
  );
}
