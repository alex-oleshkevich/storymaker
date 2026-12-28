import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';

const TAGS = 'cmap head hhea hmtx maxp name OS/2 post cvt fpgm glyf loca prep CFF VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'.split(' ');

export function glyphs(file) {
  const b = readFileSync(file);
  if (b.toString('latin1', 0, 4) !== 'wOF2') throw Error(`${file}: нужен woff2`);
  let p = 48, at = 0, cmap = null;
  const base = () => { let v = 0; for (let i = 0; i < 5; i++) { const x = b[p++]; v = v * 128 + (x & 127); if (!(x & 128)) break } return v };
  for (let n = b.readUInt16BE(12); n > 0; n--) {
    const flags = b[p++], known = flags & 63, tag = known === 63 ? b.toString('latin1', p, p += 4) : TAGS[known], kind = flags >> 6, size = base();
    const changed = ['glyf', 'loca'].includes(tag) ? kind !== 3 : kind !== 0, length = changed ? base() : size;
    if (tag === 'cmap') cmap = [at, length];
    at += length;
  }
  const data = brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20))), t = data.subarray(cmap[0], cmap[0] + cmap[1]), out = new Set();
  for (let i = 0; i < t.readUInt16BE(2); i++) {
    const s = t.readUInt32BE(8 + i * 8), format = t.readUInt16BE(s);
    if (format === 12) for (let g = 0; g < t.readUInt32BE(s + 12); g++) { const q = s + 16 + g * 12; for (let c = t.readUInt32BE(q); c <= t.readUInt32BE(q + 4); c++) out.add(c) }
    if (format === 4) {
      const n = t.readUInt16BE(s + 6) / 2;
      for (let k = 0; k < n; k++) {
        const end = t.readUInt16BE(s + 14 + k * 2), start = t.readUInt16BE(s + 16 + n * 2 + k * 2), delta = t.readUInt16BE(s + 16 + n * 4 + k * 2), r = s + 16 + n * 6 + k * 2, range = t.readUInt16BE(r);
        for (let c = start; c <= end && c < 65535; c++) if (range ? t.readUInt16BE(r + range + (c - start) * 2) : c + delta & 65535) out.add(c);
      }
    }
  }
  return out;
}

const light = hex => { const x = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex, [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(x.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };
