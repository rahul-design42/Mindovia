import ApiError from '../../../utils/ApiError';

/**
 * Reads the printed text of a PDF as lines in reading order: columns one after the other,
 * raised and lowered digits kept (x², H₂O), running headers, page numbers and slanted watermarks left out.
 */
export interface Line {
  text: string; // a wide gap inside a line is a tab
  page: number;
  indent: number; // from the left edge of its column
  size: number; // height of the letters
}
interface Bit { s: string; x: number; y: number; w: number; h: number }
interface Placed extends Line { y: number; height: number }

export const MAX_PAGES = 60;

const UP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '–': '⁻', '(': '⁽', ')': '⁾', n: 'ⁿ' };
const DOWN: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '−': '₋', '(': '₍', ')': '₎' };
const LIGATURES: Record<string, string> = { 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' };

const clean = (s: string) =>
  s.replace(/[ﬀ-ﬆ]/g, (c) => LIGATURES[c] ?? c).replace(/[\u00a0\u2000-\u200a\u202f\u3000\t\r\n]/g, ' ')
    .replace(/[\u00ad\u200b\u200e\u200f\u2060\ufeff\u0000-\u0008\u000b-\u001f]/g, '').replace(/[\uf0b7\uf0a7\uf0d8]/g, '•');
const shift = (s: string, map: Record<string, string>) => ([...s].every((c) => map[c]) ? [...s].map((c) => map[c]).join('') : null);
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** Bits that share a baseline, top to bottom. */
const rowsOf = (bits: Bit[]) => {
  const rows: Bit[][] = [];
  for (const b of [...bits].sort((p, q) => q.y - p.y)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - b.y) <= 0.3 * Math.max(row[0].h, b.h)) row.push(b);
    else rows.push([b]);
  }
  return rows;
};

const QUESTION_START = /^(?:Q\w{0,7}\s*[.\-]?\s*)?\d{1,3}\s*[.)]/i;
const FIRST_OPTION = /^[([]?\s*[Aa]\s*[)\].]/;
const ANY_OPTION = /^[([]?\s*[A-Da-d1-4]\s*[)\]]/;

/** Where the gap between two columns is, or null when the page has one column. */
const gutter = (bits: Bit[], width: number, known: number | null) => {
  const rows = rowsOf(bits).map((r) => r.sort((a, b) => a.x - b.x));
  const fits = (at: number) => {
    let blocked = 0;
    for (const r of rows) {
      const left = Math.max(-Infinity, ...r.filter((b) => b.x < at).map((b) => b.x + b.w));
      const right = Math.min(Infinity, ...r.filter((b) => b.x >= at).map((b) => b.x));
      if (left > at || right - left < 7) blocked++;
    }
    return blocked;
  };
  // A short last page follows the columns of the page before it.
  if (known !== null && fits(known) <= rows.length * 0.2) return known;
  if (rows.length < 8) return null;
  let best: { at: number; blocked: number } | null = null;
  for (let at = width * 0.35; at <= width * 0.65; at += 2) {
    const blocked = fits(at);
    if (!best || blocked < best.blocked) best = { at, blocked };
  }
  if (!best || best.blocked > rows.length * 0.2) return null;
  const { at } = best;
  const starts = rows.map((r) => r.filter((b) => b.x >= at)).filter((r) => r.length).map((r) => r.map((b) => b.s).join(' ').trim());
  const chars = (list: Bit[]) => list.reduce((n, b) => n + b.s.length, 0);
  if (starts.length < rows.length * 0.25 || chars(bits.filter((b) => b.x >= at)) < chars(bits) * 0.2) return null;
  // Options set side by side, "(a) … (b) …", look like a second column that never has a question or an (a) in it.
  if (!starts.some((s) => QUESTION_START.test(s) || FIRST_OPTION.test(s)) && starts.some((s) => ANY_OPTION.test(s))) return null;
  return at;
};

/** The page cut into pieces that are read one after the other. */
const pieces = (bits: Bit[], at: number | null): Bit[][] => {
  if (at === null) return [bits];
  const out: Bit[][] = [];
  let left: Bit[] = [], right: Bit[] = [];
  const flush = () => { out.push(left, right); left = []; right = []; };
  for (const row of rowsOf(bits)) {
    // A heading across both columns ends what is above it.
    if (row.some((b) => b.x < at - 4 && b.x + b.w > at + 4)) { flush(); out.push(row); continue; }
    for (const b of row) (b.x < at ? left : right).push(b);
  }
  flush();
  return out.filter((p) => p.length);
};

const linesOf = (bits: Bit[], page: number): Placed[] => {
  const usual = median(bits.flatMap((b) => Array(Math.min(b.s.length, 80)).fill(b.h)));
  const small = bits.filter((b) => b.h < usual * 0.88);
  const rows = rowsOf(bits.filter((b) => b.h >= usual * 0.88));
  // Raised and lowered characters belong to the line they touch. Anything else small is a line of its own.
  const alone: Bit[] = [];
  for (const b of small) {
    let row: Bit[] | undefined, near = Infinity;
    for (const r of rows) {
      const off = Math.abs(r[0].y - b.y);
      if (off < near && off < r[0].h * 0.7 && r.some((o) => Math.abs(o.x + o.w - b.x) < o.h * 0.4 || Math.abs(b.x + b.w - o.x) < o.h * 0.4)) { row = r; near = off; }
    }
    if (row) row.push(b); else alone.push(b);
  }
  const all = [...rows, ...rowsOf(alone)].sort((a, b) => b[0].y - a[0].y);
  const edge = Math.min(...bits.map((b) => b.x));
  return all.map((row) => {
    const base = row[0];
    const tall = Math.max(...row.map((b) => b.h));
    const sorted = [...row].sort((a, b) => a.x - b.x);
    let text = '', last: Bit | null = null;
    for (const b of sorted) {
      if (last && last.s === b.s && Math.abs(last.x - b.x) < 1.5) continue; // printed twice to look bold
      let s = b.s;
      if (b.h < base.h * 0.88) {
        const rise = (b.y - base.y) / base.h;
        const t = s.trim();
        if (rise > 0.15) s = shift(t, UP) ?? (/^(st|nd|rd|th|°|o)$/.test(t) ? t : `^${t}`);
        else if (rise < -0.06) s = shift(t, DOWN) ?? t;
      }
      if (last) {
        const gap = b.x - (last.x + last.w);
        if (gap > tall * 1.2) text += '\t';
        else if (gap > tall * 0.17 && !/\s$/.test(text) && !/^\s/.test(s)) text += ' ';
      }
      text += s;
      last = b;
    }
    return { text: text.replace(/ *\t[\t ]*/g, '\t').replace(/ {2,}/g, ' ').trim(), page, indent: sorted[0].x - edge, size: base.h, y: base.y, height: 0 };
  }).filter((l) => l.text);
};

const PAGE_NUMBER = /^(?:page\s*(?:no\.?)?)?[\s\-–—|[(]*\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?[\s\-–—|\])]*$/i;

/** Takes out what is printed on every page: headers, footers and page numbers. */
const withoutMargins = (pages: Placed[][]) => {
  const inMargin = (l: Placed) => l.y > l.height * 0.92 || l.y < l.height * 0.08;
  // The same words at the same height. A question or option near the edge of the page is never a footer.
  const key = (l: Placed) => `${Math.round(l.y / 4)} ` + l.text.replace(/\d+/g, '#').replace(/\s+/g, ' ').toLowerCase();
  const seen = new Map<string, number>();
  for (const p of pages) for (const k of new Set(p.filter(inMargin).map(key))) seen.set(k, (seen.get(k) ?? 0) + 1);
  const often = Math.max(2, pages.length * 0.4);
  const everywhere = new Map<string, number>();
  for (const p of pages) for (const k of new Set(p.map(key))) everywhere.set(k, (everywhere.get(k) ?? 0) + 1);
  const always = (l: Placed) => (everywhere.get(key(l)) ?? 0) >= Math.max(3, pages.length * 0.6) && !QUESTION_START.test(l.text);
  return pages.map((p) => p.filter((l) =>
    !/^\(?p\.?\s?t\.?\s?o\.?\)?$/i.test(l.text) && (ANY_OPTION.test(l.text) || FIRST_OPTION.test(l.text) || !(always(l) || (inMargin(l) && (PAGE_NUMBER.test(l.text) || (seen.get(key(l)) ?? 0) >= often))))));
};

export const readPdf = async (data: Buffer): Promise<Line[]> => {
  if (!data.subarray(0, 1024).includes('%PDF-')) throw new ApiError(400, 'That file is not a PDF.');
  const { PDFParse } = require('pdf-parse'); // heavy, so loaded only when a paper is read
  const reader = new PDFParse({ data: new Uint8Array(data), verbosity: 0, isEvalSupported: false });
  try {
    const doc = await reader.load().catch((e: any) => {
      throw new ApiError(400, /password/i.test(`${e?.name} ${e?.message}`) ? 'That PDF is locked with a password.' : 'That PDF could not be opened.');
    });
    if (doc.numPages > MAX_PAGES) throw new ApiError(400, `That PDF has ${doc.numPages} pages. A paper can have up to ${MAX_PAGES}.`);
    const pages: Placed[][] = [];
    let columns: number | null = null;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const [x0, y0, x1, y1] = page.view as number[];
      const { items } = await page.getTextContent();
      const bits: Bit[] = [];
      for (const i of items as any[]) {
        const s = clean(i.str ?? '');
        if (!s.trim()) continue;
        const [a, b, c, d, x, y] = i.transform as number[];
        if (Math.abs(b) > Math.abs(a) * 0.1) continue; // slanted: a watermark
        bits.push({ s, x: x - x0, y: y - y0, w: i.width, h: Math.hypot(c, d) || i.height || 10 });
      }
      page.cleanup();
      if (!bits.length) continue;
      columns = gutter(bits, x1 - x0, columns);
      pages.push(pieces(bits, columns).flatMap((p) => linesOf(p, n)).map((l) => ({ ...l, height: y1 - y0 })));
    }
    const lines = withoutMargins(pages).flat();
    const text = lines.map((l) => l.text).join('');
    const letters = text.replace(/\s/g, '').length;
    if (letters < 40 * Math.max(1, Math.min(3, doc.numPages))) throw new ApiError(422, 'This PDF has no printed text in it. It looks like a scan or photos.');
    if ((text.match(/[\ufffd\ue000-\uf8ff]/g)?.length ?? 0) > letters * 0.2) throw new ApiError(422, 'The text in this PDF uses a font that cannot be read.');
    return lines.map(({ text: t, page, indent, size }) => ({ text: t, page, indent, size }));
  } finally {
    await reader.destroy().catch(() => undefined);
  }
};
