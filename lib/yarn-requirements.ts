/**
 * What a pattern is for (products.craft), and, for knitting and crochet, how
 * much yarn it needs, as on a pattern's materials list.
 * Stored on products.yarn_requirements (jsonb, optional). Information only:
 * we don't sell yarn, so nothing is matched to inventory.
 */
export type Craft = 'sewing' | 'knitting' | 'crochet' | 'embroidery';

export const CRAFT_LABELS: Record<Craft, string> = {
  sewing: 'Sewing',
  knitting: 'Knitting',
  crochet: 'Crochet',
  embroidery: 'Embroidery',
};

export function normalizeCraft(raw: unknown): Craft {
  return raw === 'knitting' || raw === 'crochet' || raw === 'embroidery' ? raw : 'sewing';
}

export const usesYarn = (craft: Craft) => craft === 'knitting' || craft === 'crochet';
/** Sewing patterns list fabric; embroidery designs list stitch details instead. */
export const usesFabric = (craft: Craft) => craft === 'sewing';

/** Craft Yarn Council standard weights, thinnest first. */
export type YarnWeight =
  | 'lace'
  | 'fingering'
  | 'sport'
  | 'dk'
  | 'worsted'
  | 'aran'
  | 'bulky'
  | 'super_bulky'
  | 'jumbo';

export const YARN_WEIGHTS: { value: YarnWeight; label: string }[] = [
  { value: 'lace', label: 'Lace (0)' },
  { value: 'fingering', label: 'Fingering / sock (1)' },
  { value: 'sport', label: 'Sport (2)' },
  { value: 'dk', label: 'DK (3)' },
  { value: 'worsted', label: 'Worsted (4)' },
  { value: 'aran', label: 'Aran (4)' },
  { value: 'bulky', label: 'Bulky / chunky (5)' },
  { value: 'super_bulky', label: 'Super bulky (6)' },
  { value: 'jumbo', label: 'Jumbo (7)' },
];

export const yarnWeightLabel = (w: YarnWeight) => YARN_WEIGHTS.find(x => x.value === w)?.label ?? w;

export type YarnUnit = 'yards' | 'meters';

export type YarnRequirements = {
  weight: YarnWeight;
  /** e.g. "Merino wool, 2 strands held together" */
  suggested: string;
  /** e.g. "US 7 / 4.5 mm" (a hook size for crochet) */
  toolSize: string;
  /** e.g. "20 sts × 28 rows = 4 in in stockinette" */
  gauge: string;
  /** The unit the designer entered amounts in; shown converted to the other too. */
  unit: YarnUnit;
  /** e.g. [{ label: "S–M", amount: 900 }, { label: "L–XL", amount: 1150 }] */
  sizes: { label: string; amount: number }[];
};

export const EMPTY_YARN_REQUIREMENTS: YarnRequirements = {
  weight: 'worsted',
  suggested: '',
  toolSize: '',
  gauge: '',
  unit: 'yards',
  sizes: [{ label: 'All sizes', amount: 0 }],
};

const YARDS_PER_METER = 1.0936;
const MAX_AMOUNT = 20000;

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Clean up user input. Returns null if no amount was entered (the section is optional). */
export function normalizeYarnRequirements(raw: unknown): YarnRequirements | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<YarnRequirements>;
  const sizes = (Array.isArray(r.sizes) ? r.sizes : [])
    .map(s => ({
      label: text(s?.label, 40),
      amount: typeof s?.amount === 'number' && Number.isFinite(s.amount) ? Math.round(s.amount) : 0,
    }))
    .filter(s => s.amount > 0 && s.amount <= MAX_AMOUNT)
    .slice(0, 12);
  sizes.forEach((s, i) => {
    if (!s.label) s.label = sizes.length === 1 ? 'All sizes' : `Size ${i + 1}`;
  });
  if (sizes.length === 0) return null;
  return {
    weight: YARN_WEIGHTS.some(w => w.value === r.weight) ? (r.weight as YarnWeight) : 'worsted',
    suggested: text(r.suggested, 200),
    toolSize: text(r.toolSize, 60),
    gauge: text(r.gauge, 120),
    unit: r.unit === 'meters' ? 'meters' : 'yards',
    sizes,
  };
}

/** "1,200 yd (1,097 m)" in the designer's unit first, the other in brackets. */
export function formatYarnAmount(amount: number, unit: YarnUnit): string {
  const n = (x: number) => Math.round(x).toLocaleString('en-US');
  return unit === 'meters'
    ? `${n(amount)} m (${n(amount * YARDS_PER_METER)} yd)`
    : `${n(amount)} yd (${n(amount / YARDS_PER_METER)} m)`;
}
