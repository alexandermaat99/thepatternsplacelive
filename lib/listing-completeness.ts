/**
 * What a listing still needs before it can go live. Drafts can be saved with
 * just a title; publishing needs everything shoppers rely on.
 */
export interface ListingFields {
  title?: string | null;
  description?: string | null;
  price?: number | string | null;
  is_free?: boolean | null;
  difficulty?: string | null;
  image_url?: string | null;
  images?: string[] | null;
  files?: string[] | null;
}

export function missingForPublish(p: ListingFields): string[] {
  const missing: string[] = [];
  if (!p.title?.trim()) missing.push('a title');
  if ((p.description?.trim().length ?? 0) < 10) missing.push('a description');
  if (!p.is_free && !(Number(p.price) >= 1)) missing.push('a price (at least $1) or mark it free');
  if (!p.difficulty) missing.push('a difficulty level');
  if (!p.image_url && !(p.images?.length)) missing.push('a photo');
  if (!p.files?.length) missing.push('the pattern file');
  return missing;
}

/** "a title, a photo and the pattern file" */
export function listMissing(missing: string[]): string {
  if (missing.length <= 1) return missing.join('');
  return `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;
}

/** Unlisted + incomplete reads as a draft; unlisted + complete as hidden. */
export function unlistedLabel(p: ListingFields): 'Draft' | 'Hidden' {
  return missingForPublish(p).length > 0 ? 'Draft' : 'Hidden';
}
