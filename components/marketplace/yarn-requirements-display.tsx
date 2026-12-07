import { Shirt } from 'lucide-react';
import {
  formatYarnAmount,
  yarnWeightLabel,
  type Craft,
  type YarnRequirements,
} from '@/lib/yarn-requirements';

/** "Yarn needed" box on the product page (and the listing preview). */
export function YarnRequirementsDisplay({
  requirements,
  craft,
}: {
  requirements: YarnRequirements;
  craft: Craft;
}) {
  const { weight, suggested, toolSize, gauge, unit, sizes } = requirements;
  const details: [string, string][] = [
    ['Yarn weight', yarnWeightLabel(weight)],
    ...(suggested ? ([['Suggested yarn', suggested]] as [string, string][]) : []),
    ...(toolSize
      ? ([[craft === 'crochet' ? 'Hook' : 'Needles', toolSize]] as [string, string][])
      : []),
    ...(gauge ? ([['Gauge', gauge]] as [string, string][]) : []),
  ];
  return (
    <div className="rounded-lg border p-4 space-y-2">
      <h3 className="font-semibold flex items-center gap-2">
        <Shirt className="h-4 w-4" /> Yarn needed
      </h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {details.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <table className="w-full text-sm">
        <tbody className="divide-y">
          {sizes.map((s, i) => (
            <tr key={i}>
              <td className="py-1.5 pr-4">{s.label}</td>
              <td className="py-1.5 text-right font-medium tabular-nums">
                {formatYarnAmount(s.amount, unit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
