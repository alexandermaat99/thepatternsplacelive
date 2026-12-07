/**
 * The name a buyer sees for a pattern file. Uploads are stored as
 * "<sellerId>/<timestamp>-<random>-<original name>"; strip the folder and the
 * prefix so downloads are called what the designer called them.
 */
export function displayFileName(filePath: string, index = 0): string {
  const base = filePath.split('/').pop() || '';
  const cleaned = base.replace(/^\d{10,}-[a-z0-9]+-/, '');
  return cleaned || base || `pattern-file-${index + 1}`;
}
