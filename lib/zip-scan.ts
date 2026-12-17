import { inflateRawSync } from 'zlib';
import { EMBROIDERY_FORMATS, sortFormats } from '@/lib/embroidery';

/**
 * Safety check for .zip files designers upload (embroidery designs, multi-file
 * patterns). Reads the zip directly (no unzip tool) and rejects anything that
 * could hurt a buyer:
 *  - only known file types are allowed inside (embroidery formats, PDFs,
 *    images, text), and every file's actual bytes are checked for programs
 *    (Windows/Mac/Linux executables, scripts) whatever it's named
 *  - no password-protected zips (can't be checked), no links or paths that
 *    escape the folder, no zip "bombs" (huge when unzipped)
 *  - zips inside the zip are checked the same way, one level deep
 * It's an allowlist check, not antivirus, but nothing runnable gets through.
 */

const MAX_ENTRIES = 2000;
const MAX_TOTAL_UNZIPPED = 400 * 1024 * 1024; // 400 MB
const MAX_RATIO = 200; // unzipped / zipped, for big entries

const ALLOWED_OTHER = new Set(['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'txt', 'rtf', 'md', 'csv', 'docx']);
const DANGEROUS = new Set([
  'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'cpl', 'dll', 'sys', 'js', 'jse', 'mjs', 'vbs', 'vbe', 'wsf', 'wsh',
  'ps1', 'psm1', 'sh', 'bash', 'zsh', 'command', 'app', 'dmg', 'pkg', 'jar', 'class', 'apk', 'lnk', 'url', 'hta',
  'html', 'htm', 'xhtml', 'svg', 'docm', 'xlsm', 'pptm', 'dotm', 'xlam', 'doc', 'xls', 'ppt', 'py', 'php', 'rb',
  'pl', 'so', 'dylib', 'iso', 'img', 'reg', 'scpt', 'workflow', 'action', 'appimage', 'deb', 'rpm', 'ipa',
]);
const IGNORED = (name: string) => {
  const base = name.split('/').pop() ?? '';
  return name.startsWith('__MACOSX/') || base.startsWith('._') || base === '.DS_Store' || base === 'Thumbs.db' || base === 'desktop.ini';
};

export type ZipScanResult = {
  ok: boolean;
  /** Plain-language reasons, shown to the designer */
  issues: string[];
  /** Something runnable or script-like was found (admins are alerted) */
  dangerous: boolean;
  formats: string[];
  hasPdf: boolean;
  fileCount: number;
  totalSize: number;
};

type Entry = {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  size: number;
  localOffset: number;
  mode: number;
};

const ext = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

function readEntries(buf: Buffer): Entry[] | string {
  // End of central directory record (last 22 bytes + up to 64 KB comment)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) return 'This isn’t a valid .zip file.';
  let count = buf.readUInt16LE(eocd + 10);
  let cdSize = buf.readUInt32LE(eocd + 12);
  let cdOffset = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    const loc = eocd - 20;
    if (loc < 0 || buf.readUInt32LE(loc) !== 0x07064b50) return 'This .zip file is damaged.';
    const z64 = Number(buf.readBigUInt64LE(loc + 8));
    if (z64 < 0 || z64 + 56 > buf.length || buf.readUInt32LE(z64) !== 0x06064b50) return 'This .zip file is damaged.';
    count = Number(buf.readBigUInt64LE(z64 + 32));
    cdSize = Number(buf.readBigUInt64LE(z64 + 40));
    cdOffset = Number(buf.readBigUInt64LE(z64 + 48));
  }
  if (count > MAX_ENTRIES) return `This .zip has ${count} files. The limit is ${MAX_ENTRIES}.`;
  if (cdOffset + cdSize > buf.length) return 'This .zip file is damaged.';

  const entries: Entry[] = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return 'This .zip file is damaged.';
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    let compressedSize = buf.readUInt32LE(p + 20);
    let size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const mode = buf.readUInt32LE(p + 38) >>> 16;
    let localOffset = buf.readUInt32LE(p + 42);
    const nameBuf = buf.subarray(p + 46, p + 46 + nameLen);
    const name = flags & 0x800 ? nameBuf.toString('utf8') : nameBuf.toString('latin1');
    // ZIP64 sizes live in the "extra" field
    let e = p + 46 + nameLen;
    const extraEnd = e + extraLen;
    while (e + 4 <= extraEnd) {
      const id = buf.readUInt16LE(e);
      const len = buf.readUInt16LE(e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) { size = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (compressedSize === 0xffffffff) { compressedSize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (localOffset === 0xffffffff) { localOffset = Number(buf.readBigUInt64LE(q)); }
      }
      e += 4 + len;
    }
    entries.push({ name, method, flags, compressedSize, size, localOffset, mode });
    p = extraEnd + commentLen;
  }
  return entries;
}

function entryData(buf: Buffer, entry: Entry, limit: number): Buffer {
  const o = entry.localOffset;
  if (o + 30 > buf.length || buf.readUInt32LE(o) !== 0x04034b50) throw new Error('damaged');
  const start = o + 30 + buf.readUInt16LE(o + 26) + buf.readUInt16LE(o + 28);
  const raw = buf.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return raw;
  if (entry.method === 8) return inflateRawSync(raw, { maxOutputLength: limit });
  throw new Error('method');
}

/** Real programs and scripts, by their first bytes, whatever the file is called. */
function looksExecutable(head: Buffer): string | null {
  if (head.length >= 2 && head[0] === 0x4d && head[1] === 0x5a) return 'a Windows program';
  if (head.length >= 4 && head.readUInt32BE(0) === 0x7f454c46) return 'a Linux program';
  if (head.length >= 4) {
    const m = head.readUInt32BE(0);
    if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe].includes(m)) return 'a Mac program';
  }
  if (head.length >= 2 && head[0] === 0x23 && head[1] === 0x21) return 'a script';
  return null;
}

export function scanZip(buf: Buffer, depth = 0): ZipScanResult {
  const result: ZipScanResult = { ok: false, issues: [], dangerous: false, formats: [], hasPdf: false, fileCount: 0, totalSize: 0 };
  const entries = readEntries(buf);
  if (typeof entries === 'string') {
    result.issues.push(entries);
    return result;
  }
  const formats: string[] = [];
  const notAllowed = new Set<string>();
  let budget = MAX_TOTAL_UNZIPPED;

  for (const entry of entries) {
    const name = entry.name;
    if (name.endsWith('/') || IGNORED(name)) continue;
    const base = name.split('/').pop() ?? name;

    if (name.startsWith('/') || /^[a-zA-Z]:/.test(name) || name.split(/[\\/]/).includes('..')) {
      result.issues.push(`“${base}” has a file path that points outside the zip.`);
      result.dangerous = true;
      continue;
    }
    if ((entry.mode & 0o170000) === 0o120000) {
      result.issues.push(`“${base}” is a link to another file. Links aren’t allowed.`);
      result.dangerous = true;
      continue;
    }
    if (entry.flags & 0x1) {
      result.issues.push('This .zip is password-protected, so we can’t check it. Please upload it without a password.');
      break;
    }

    const e = ext(base);
    if (DANGEROUS.has(e)) {
      result.issues.push(`“${base}” is a .${e} file, which isn’t allowed.`);
      result.dangerous = true;
      continue;
    }
    const isFormat = e in EMBROIDERY_FORMATS;
    if (!isFormat && !ALLOWED_OTHER.has(e) && e !== 'zip') {
      notAllowed.add(e ? `.${e}` : base);
      continue;
    }

    budget -= entry.size;
    if (budget < 0) {
      result.issues.push('This .zip is too big once unzipped (over 400 MB).');
      break;
    }
    if (entry.size > 10 * 1024 * 1024 && entry.compressedSize > 0 && entry.size / entry.compressedSize > MAX_RATIO) {
      result.issues.push(`“${base}” unzips to an unusually large size, which can be a sign of a harmful file.`);
      result.dangerous = true;
      continue;
    }

    let data: Buffer;
    try {
      data = entryData(buf, entry, Math.max(entry.size, 1) + 1024);
    } catch {
      result.issues.push(`“${base}” couldn’t be opened. The zip may be damaged.`);
      continue;
    }
    const program = looksExecutable(data.subarray(0, 8));
    if (program) {
      result.issues.push(`“${base}” is actually ${program}, which isn’t allowed.`);
      result.dangerous = true;
      continue;
    }

    if (e === 'zip') {
      if (depth >= 1) {
        result.issues.push(`“${base}” is a zip inside a zip inside a zip. Please flatten it to one level.`);
        continue;
      }
      const inner = scanZip(data, depth + 1);
      result.issues.push(...inner.issues.map(i => `In “${base}”: ${i}`));
      result.dangerous ||= inner.dangerous;
      formats.push(...inner.formats);
      result.hasPdf ||= inner.hasPdf;
      result.fileCount += inner.fileCount;
      result.totalSize += inner.totalSize;
      continue;
    }

    if (isFormat) formats.push(e);
    if (e === 'pdf') result.hasPdf = true;
    result.fileCount++;
    result.totalSize += entry.size;
  }

  if (notAllowed.size) {
    result.issues.push(
      `These file types aren’t allowed: ${[...notAllowed].slice(0, 6).join(', ')}. Zips can include embroidery files, PDFs, images and text files.`
    );
  }
  result.formats = sortFormats(formats);
  if (depth === 0 && result.issues.length === 0 && result.fileCount === 0) {
    result.issues.push('This .zip is empty.');
  }
  if (depth === 0 && result.issues.length === 0 && !result.formats.length && !result.hasPdf) {
    result.issues.push('This .zip has no embroidery files or PDFs in it.');
  }
  result.ok = result.issues.length === 0;
  return result;
}
