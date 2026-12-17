import { Scissors } from 'lucide-react';
import { BadgeInfo } from '@/components/marketplace/badge-info';
import {
  EMBROIDERY_FORMATS,
  EMBROIDERY_TECHNIQUES,
  formatDesignSize,
  formatLabel,
  type EmbroideryDetails,
} from '@/lib/embroidery';

/** "Embroidery details" box on the product page (and the listing preview). */
export function EmbroideryDetailsDisplay({ details }: { details: EmbroideryDetails }) {
  const { sizes, unit, stitches, colors, formats, techniques } = details;
  const facts: [string, string][] = [
    ...(stitches ? ([['Stitches', stitches.toLocaleString('en-US')]] as [string, string][]) : []),
    ...(colors ? ([['Thread colors', String(colors)]] as [string, string][]) : []),
    ...(techniques.length
      ? ([
          ['Type', techniques.map(t => EMBROIDERY_TECHNIQUES.find(x => x.value === t)?.label ?? t).join(', ')],
        ] as [string, string][])
      : []),
  ];

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <Scissors className="h-4 w-4" /> Embroidery details
      </h3>

      {formats.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-sm text-muted-foreground">Machine formats included</p>
          <div className="flex flex-wrap gap-1.5">
            {formats.map(f => (
              <BadgeInfo key={f} title={`${formatLabel(f)} files`} info={`Works with ${EMBROIDERY_FORMATS[f]?.machines ?? 'compatible machines'}.`}>
                <span className="inline-flex rounded-full border border-brand-line bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-deep">
                  {formatLabel(f)}
                </span>
              </BadgeInfo>
            ))}
          </div>
        </div>
      )}

      {sizes.length > 0 && (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-normal">Design size</th>
              <th className="py-1 text-right font-normal">Width × height</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {sizes.map((s, i) => (
              <tr key={i}>
                <td className="py-1.5 pr-4">{s.label || `Size ${i + 1}`}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{formatDesignSize(s.width, s.height, unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {facts.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <p className="text-xs text-muted-foreground">
        Instant download as a .zip. Unzip it on a computer, then copy the format for your machine to it by USB or
        your machine’s app.
      </p>
    </div>
  );
}
