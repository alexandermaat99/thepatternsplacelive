/**
 * Machine embroidery designs: listing details (products.embroidery_details,
 * jsonb, optional) and the machine file formats we recognize.
 */

/** Machine formats, by file extension, with the machines that read them. */
export const EMBROIDERY_FORMATS: Record<string, { label: string; machines: string }> = {
  pes: { label: 'PES', machines: 'Brother, Baby Lock, Deco' },
  pec: { label: 'PEC', machines: 'Brother, Baby Lock' },
  dst: { label: 'DST', machines: 'Tajima and most commercial machines' },
  exp: { label: 'EXP', machines: 'Melco, Bernina' },
  jef: { label: 'JEF', machines: 'Janome, Elna' },
  sew: { label: 'SEW', machines: 'Janome, Elna (older)' },
  vp3: { label: 'VP3', machines: 'Husqvarna Viking, Pfaff' },
  vip: { label: 'VIP', machines: 'Husqvarna Viking, Pfaff' },
  hus: { label: 'HUS', machines: 'Husqvarna Viking' },
  shv: { label: 'SHV', machines: 'Husqvarna Viking' },
  pcs: { label: 'PCS', machines: 'Pfaff' },
  xxx: { label: 'XXX', machines: 'Singer' },
  csd: { label: 'CSD', machines: 'Singer, Poem' },
  art: { label: 'ART', machines: 'Bernina' },
  dsb: { label: 'DSB', machines: 'Barudan' },
  dsz: { label: 'DSZ', machines: 'ZSK' },
  u01: { label: 'U01', machines: 'Barudan' },
  tap: { label: 'TAP', machines: 'Happy' },
  '10o': { label: '10O', machines: 'Toyota' },
  emb: { label: 'EMB', machines: 'Wilcom (editable source file)' },
  bx: { label: 'BX', machines: 'Embrilliance (fonts)' },
};

export const formatLabel = (ext: string) => EMBROIDERY_FORMATS[ext]?.label ?? ext.toUpperCase();

/** Common formats first, in this order, when listing what's included. */
const FORMAT_ORDER = ['pes', 'dst', 'jef', 'exp', 'vp3', 'vip', 'hus', 'xxx', 'pcs', 'art', 'sew', 'pec', 'shv', 'csd'];
export function sortFormats(formats: string[]) {
  const rank = (f: string) => {
    const i = FORMAT_ORDER.indexOf(f);
    return i === -1 ? 100 : i;
  };
  return [...new Set(formats)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export const EMBROIDERY_TECHNIQUES = [
  { value: 'ith', label: 'In-the-hoop project' },
  { value: 'applique', label: 'Appliqué' },
  { value: 'fsl', label: 'Freestanding lace' },
  { value: 'quilting', label: 'Quilt blocks' },
  { value: 'font', label: 'Font / monogram' },
] as const;
export type EmbroideryTechnique = (typeof EMBROIDERY_TECHNIQUES)[number]['value'];

export type EmbroideryUnit = 'in' | 'mm';

export type EmbroideryDetails = {
  unit: EmbroideryUnit;
  /** One row per design size, e.g. { label: '4×4 hoop', width: 3.9, height: 3.6 } */
  sizes: { label: string; width: number; height: number }[];
  /** Stitch count (of the largest size, or the only one) */
  stitches: number | null;
  /** Number of thread colors / color changes */
  colors: number | null;
  /** Machine formats included, by file extension (e.g. ['pes', 'dst']) */
  formats: string[];
  techniques: EmbroideryTechnique[];
};

export const emptyEmbroideryDetails = (): EmbroideryDetails => ({
  unit: 'in',
  sizes: [{ label: '', width: 0, height: 0 }],
  stitches: null,
  colors: null,
  formats: [],
  techniques: [],
});

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Clean stored or form data; null when there's nothing worth showing. */
export function normalizeEmbroideryDetails(raw: unknown): EmbroideryDetails | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const unit: EmbroideryUnit = r.unit === 'mm' ? 'mm' : 'in';
  const sizes = (Array.isArray(r.sizes) ? r.sizes : [])
    .map(s => {
      const o = (s ?? {}) as Record<string, unknown>;
      return {
        label: String(o.label ?? '').trim().slice(0, 40),
        width: num(o.width) ?? 0,
        height: num(o.height) ?? 0,
      };
    })
    .filter(s => s.width > 0 && s.height > 0)
    .slice(0, 12);
  const formats = sortFormats(
    (Array.isArray(r.formats) ? r.formats : [])
      .map(f => String(f).toLowerCase().replace(/^\./, ''))
      .filter(f => f in EMBROIDERY_FORMATS)
  );
  const allowed = new Set<string>(EMBROIDERY_TECHNIQUES.map(t => t.value));
  const techniques = (Array.isArray(r.techniques) ? r.techniques : []).filter(
    (t): t is EmbroideryTechnique => typeof t === 'string' && allowed.has(t)
  );
  const stitches = num(r.stitches);
  const colors = num(r.colors);
  const details: EmbroideryDetails = {
    unit,
    sizes,
    stitches: stitches ? Math.round(stitches) : null,
    colors: colors ? Math.round(colors) : null,
    formats,
    techniques,
  };
  const hasAnything = sizes.length || formats.length || techniques.length || details.stitches || details.colors;
  return hasAnything ? details : null;
}

/** 3.9 × 3.6 in (99 × 91 mm) */
export function formatDesignSize(w: number, h: number, unit: EmbroideryUnit) {
  const round = (n: number, d: number) => Number(n.toFixed(d)).toString();
  if (unit === 'mm') return `${round(w, 0)} × ${round(h, 0)} mm (${round(w / 25.4, 1)} × ${round(h / 25.4, 1)} in)`;
  return `${round(w, 2)} × ${round(h, 2)} in (${round(w * 25.4, 0)} × ${round(h * 25.4, 0)} mm)`;
}
