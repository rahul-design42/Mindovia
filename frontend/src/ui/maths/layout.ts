import katex from 'katex';

/*
 * Maths without a web page inside the app. KaTeX reads the formula and decides where everything goes; its own answer
 * is HTML that needs a browser. This walks the tree it makes and works out the same places as plain numbers, which
 * `Formula` then draws with SVG on a phone and in a browser alike.
 *
 * All numbers are in em. y grows downwards and 0 is the baseline.
 */

export type Glyph = { x: number; y: number; size: number; font: string; text: string };
export type Bar = { x: number; y: number; w: number; h: number };
/** A drawn shape in a window of its own: what is outside the window is not seen. */
export type Shape = { x: number; y: number; w: number; h: number; d: string; box: string; stretch: boolean };
export type Laid = { w: number; up: number; down: number; glyphs: Glyph[]; bars: Bar[]; shapes: Shape[]; frames: Bar[] };

type Node = {
  classes?: string[];
  children?: Node[];
  style?: Record<string, string>;
  height?: number;
  depth?: number;
  text?: string;
  width?: number;
  italic?: number;
  attributes?: Record<string, string>;
  toMarkup?: () => string;
};
type Align = 'l' | 'c' | 'r';
type Look = { size: number; font: string; align: Align };
/** A piece laid out from x = 0. `fill` pieces take the width they are given; `put` writes them at a place. */
type Piece = { w: number; fill?: boolean; put: (x: number, y: number, width: number) => void };

const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.44, 1.728, 2.074, 2.488];
const FONTS: Record<string, string> = {
  mathnormal: 'Math-Italic',
  mathit: 'Main-Italic',
  textit: 'Main-Italic',
  mathrm: 'Main-Regular',
  textrm: 'Main-Regular',
  mainrm: 'Main-Regular',
  mathbf: 'Main-Bold',
  textbf: 'Main-Bold',
  boldsymbol: 'Math-BoldItalic',
  amsrm: 'AMS-Regular',
  mathbb: 'AMS-Regular',
  textbb: 'AMS-Regular',
  mathcal: 'Caligraphic-Regular',
  mathscr: 'Script-Regular',
  mathsf: 'SansSerif-Regular',
  textsf: 'SansSerif-Regular',
  mathtt: 'Typewriter-Regular',
  texttt: 'Typewriter-Regular',
  'small-op': 'Size1-Regular',
  'large-op': 'Size2-Regular',
  'delim-size1': 'Size1-Regular',
  'delim-size4': 'Size4-Regular',
};
export const FONT_NAMES = [...new Set([...Object.values(FONTS), 'Size3-Regular'])];

const em = (v?: string) => (v ? parseFloat(v) || 0 : 0);

const dom = (tex: string, display: boolean) =>
  (katex as unknown as { __renderToDomTree: (t: string, o: object) => Node }).__renderToDomTree(tex, {
    output: 'html',
    displayMode: display,
    throwOnError: true,
    strict: false,
    trust: false,
    maxSize: 20,
    maxExpand: 200,
  });

export function layout(tex: string, display = false): Laid | null {
  let tree: Node;
  try {
    tree = dom(tex, display);
  } catch {
    return null;
  }
  const out: Laid = { w: 0, up: 0, down: 0, glyphs: [], bars: [], shapes: [], frames: [] };
  const root = find(tree, 'katex-html') ?? tree;
  const whole = row(root.children ?? [], { size: 1, font: 'Main-Regular', align: 'l' }, out);
  whole.put(0, 0, whole.w);
  for (const b of root.children ?? []) {
    out.up = Math.max(out.up, b.height ?? 0);
    out.down = Math.max(out.down, b.depth ?? 0);
  }
  out.w = whole.w;
  return out;
}

const PLAIN: Record<string, string> = {
  'Main-Regular': '\\text',
  'Main-Bold': '\\textbf',
  'Main-Italic': '\\textit',
  'SansSerif-Regular': '\\textsf',
  'Typewriter-Regular': '\\texttt',
  'AMS-Regular': '\\mathbb',
};
const widths = new Map<string, number>();
/** KaTeX joins letters that stand together, "10" or "if ", but tells only the width of the first. The others are asked for one by one. */
const widthOf = (n: Node, font: string) => {
  const chars = [...(n.text ?? '')];
  if (chars.length < 2) return n.width ?? 0.5;
  return chars.reduce((sum, ch) => {
    if (/\s/.test(ch)) return sum + 0.25;
    const key = font + ch;
    let w = widths.get(key);
    if (w === undefined) {
      const tex = /[#$%&_{}]/.test(ch) ? `\\${ch}` : ch === '\\' ? '\\textbackslash{}' : ch === '~' ? '\\textasciitilde{}' : ch === '^' ? '\\textasciicircum{}' : ch;
      try {
        const one = find(dom(`${PLAIN[font] ?? ''}{${tex}}`, false), 'base');
        w = symbolIn(one)?.width ?? 0.5;
      } catch {
        w = 0.5;
      }
      widths.set(key, w);
    }
    return sum + w;
  }, 0);
};
const symbolIn = (n?: Node): Node | undefined => (n?.text !== undefined ? n : n?.children?.reduce<Node | undefined>((hit, x) => hit ?? symbolIn(x), undefined));

const find = (n: Node, name: string): Node | undefined =>
  n.classes?.includes(name) ? n : n.children?.reduce<Node | undefined>((hit, x) => hit ?? find(x, name), undefined);

/** Pieces one after another on a line. */
function row(nodes: Node[], look: Look, out: Laid): Piece {
  const pieces = nodes.map((n) => piece(n, look, out));
  return {
    w: pieces.reduce((t, p) => t + p.w, 0),
    fill: pieces.some((p) => p.fill),
    put: (x, y, width) => {
      for (const p of pieces) {
        p.put(x, y, p.fill ? width : p.w);
        x += p.w;
      }
    },
  };
}

function piece(n: Node, given: Look, out: Laid): Piece {
  const cls = (n.classes ?? []).filter(Boolean);
  const is = (name: string) => cls.includes(name);
  const style = n.style ?? {};
  const look = { ...given };
  const from = cls.map((x) => /^reset-size(\d+)$/.exec(x)?.[1]).find(Boolean);
  if (from) {
    const to = cls.map((x) => /^size(\d+)$/.exec(x)?.[1]).find(Boolean);
    if (to) look.size *= SIZES[+to - 1] / SIZES[+from - 1];
  }
  if (is('delimsizing')) {
    const big = cls.map((x) => /^size([1-4])$/.exec(x)?.[1]).find(Boolean);
    if (big) look.font = `Size${big}-Regular`;
  }
  for (const x of cls) if (Object.prototype.hasOwnProperty.call(FONTS, x)) look.font = FONTS[x];
  if (is('mfrac') || is('accent') || is('op-limits') || is('x-arrow') || is('mover') || is('munder') || is('col-align-c')) look.align = 'c';
  if (is('msupsub') || is('svg-align') || is('col-align-l')) look.align = 'l';
  if (is('col-align-r')) look.align = 'r';

  const k = look.size;
  // Moved from where it would be, without moving what follows.
  const dx = em(style.left) * k;
  const dy = (em(style.top) - em(style.bottom)) * k;
  const before = (em(style.marginLeft) + em(style.paddingLeft) + (is('cancel-lap') ? -0.2 : 0)) * k;
  const after = (em(style.marginRight) + em(style.paddingRight) + (is('cancel-lap') ? -0.2 : 0)) * k;

  if (is('strut') || is('pstrut') || is('vlist-s')) return { w: 0, put: () => {} };
  if (is('nulldelimiter')) return { w: 0.12 * k, put: () => {} };

  if (n.text !== undefined) {
    const text = n.text;
    const w = (widthOf(n, look.font) + (n.italic ?? 0)) * k;
    return {
      w: before + w + after,
      put: (x, y) => {
        if (text.trim() && text !== '\u200b') out.glyphs.push({ x: x + before + dx, y: y + dy, size: k, font: look.font, text });
      },
    };
  }
  if (is('vlist-t')) return stack(n, look, out);
  if (is('frac-line') || is('overline-line') || is('underline-line') || is('hline') || is('hdashline')) {
    const h = Math.max(0.04, em(style.borderBottomWidth)) * k;
    return { w: 0, fill: true, put: (x, y, width) => out.bars.push({ x, y: y - h, w: width, h }) };
  }
  if (is('rule')) {
    const w = em(style.borderRightWidth) * k;
    const h = em(style.borderTopWidth) * k;
    return { w: before + w + after, put: (x, y) => out.bars.push({ x: x + before, y: y - h + dy, w, h }) };
  }
  if (is('vertical-separator')) {
    const h = em(style.height) * k;
    const w = Math.max(0.04, em(style.borderRightWidth)) * k;
    return { w: before + w + after, put: (x, y) => out.bars.push({ x: x + before, y: y - em(style.verticalAlign) * k - h, w, h }) };
  }
  if (is('fbox')) {
    const h = em(style.height) * k;
    return { w: 0, fill: true, put: (x, y, width) => out.frames.push({ x, y: y - h, w: width, h }) };
  }
  // A window onto a drawn shape: a root sign, an arrow, a brace, a wide hat.
  const svgs = (n.children ?? []).flatMap((x) => (x.attributes?.viewBox || isLines(x) ? [{ node: x, part: cls }] : (x.children ?? []).filter((y) => y.attributes?.viewBox).map((y) => ({ node: y, part: x.classes ?? [] }))));
  if (style.height && svgs.length) {
    const h = em(style.height) * k;
    const own = em(style.width) * k;
    return {
      w: Math.max(own, em(style.minWidth) * k),
      fill: !own,
      put: (x, y, width) => {
        for (const { node, part } of svgs) draw(node, part, x + dx, y - h + dy, own || width, h, k, out);
      },
    };
  }

  const inner = row(n.children ?? [], look, out);
  const pad = is('boxpad') ? 0.3 * k : is('cancel-pad') ? 0.2 * k : is('x-arrow-pad') ? 0.5 * k : 0;
  // An accent takes no room of its own: what it stands on does.
  const none = is('accent-body') && !is('accent-full');
  const lap = is('llap') || is('rlap') || is('clap');
  const w = none || lap ? 0 : Math.max(inner.w + 2 * pad, em(style.width) * k, em(style.minWidth) * k);
  const root = is('root') ? 0.2777777778 * k : 0;
  return {
    w: before + w + after + (is('root') ? (0.2777777778 - 0.5555555556) * k : 0),
    fill: inner.fill,
    put: (x, y, width) => {
      const shift = is('llap') ? -inner.w : is('clap') ? -inner.w / 2 : 0;
      inner.put(x + before + root + pad + dx + shift, y + dy, inner.fill ? Math.max(0, width - before - after) : inner.w);
    },
  };
}

/** A column: each child at its own height. The widest decides the width, and lines and shapes stretch to it. */
function stack(n: Node, look: Look, out: Laid): Piece {
  const rows = (n.children ?? []).filter((r) => r.classes?.includes('vlist-r'));
  const list = rows[0]?.children?.find((x) => x.classes?.includes('vlist'));
  const k = look.size;
  const items = (list?.children ?? []).flatMap((wrap) => {
    const strut = wrap.children?.find((x) => x.classes?.includes('pstrut'));
    if (!strut) return [];
    const own: Look = { ...look, align: wrap.classes?.includes('svg-align') ? 'l' : look.align };
    const left = em(wrap.style?.marginLeft) * k;
    const right = em(wrap.style?.marginRight) * k;
    return [{ y: (em(wrap.style?.top) + em(strut.style?.height)) * k, left, right, align: own.align, p: row(wrap.children!.filter((x) => x !== strut), own, out) }];
  });
  const w = items.reduce((m, i) => Math.max(m, i.left + i.p.w + i.right), 0);
  return {
    w,
    put: (x, y) => {
      for (const { y: at, left, right, align, p } of items) {
        const room = w - left - right;
        const shift = p.fill || align === 'l' ? 0 : align === 'c' ? (room - p.w) / 2 : room - p.w;
        p.put(x + left + shift, y + at, p.fill ? room : p.w);
      }
    },
  };
}

const isLines = (n: Node) => !!n.attributes && !n.attributes.viewBox && !!n.children?.some((x) => x.attributes?.x1 !== undefined);

function draw(node: Node, part: string[], x: number, y: number, width: number, h: number, k: number, out: Laid) {
  if (isLines(node)) {
    // The strokes of \cancel: from corner to corner.
    const at = (v: string | undefined, whole: number) => (v?.endsWith('%') ? (parseFloat(v) / 100) * whole : em(v) * k);
    for (const l of node.children ?? []) {
      const a = l.attributes ?? {};
      const [x1, y1, x2, y2] = [at(a.x1, width), at(a.y1, h), at(a.x2, width), at(a.y2, h)];
      const t = 0.023 * k;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const [nx, ny] = [(-(y2 - y1) / len) * t, ((x2 - x1) / len) * t];
      out.shapes.push({
        x, y, w: width, h, stretch: false, box: `0 0 ${width} ${h}`,
        d: `M${x1 + nx} ${y1 + ny}L${x2 + nx} ${y2 + ny}L${x2 - nx} ${y2 - ny}L${x1 - nx} ${y1 - ny}Z`,
      });
    }
    return;
  }
  const [, , bw, bh] = node.attributes!.viewBox.split(' ').map(Number);
  const keep = node.attributes!.preserveAspectRatio ?? '';
  // Long braces are three shapes side by side, each in its part of the width.
  const [start, share] = part.includes('brace-left') ? [0, 0.251] : part.includes('brace-center') ? [0.25, 0.5] : part.includes('brace-right') ? [0.749, 0.251]
    : part.includes('halfarrow-left') ? [0, 0.502] : part.includes('halfarrow-right') ? [0.498, 0.502] : [0, 1];
  const w = width * share;
  const left = x + width * start;
  for (const p of node.children ?? []) {
    const d = /\sd=['"]([^'"]+)['"]/.exec(p.toMarkup?.() ?? '')?.[1];
    if (!d) continue;
    if (keep === 'none') out.shapes.push({ x: left, y, w, h, d, box: `0 0 ${bw} ${bh}`, stretch: true });
    else {
      // Drawn at its true size; the window shows its left end, its middle or its right end.
      const seen = (w / h) * bh;
      const from = keep.startsWith('xMax') ? bw - seen : keep.startsWith('xMid') ? (bw - seen) / 2 : 0;
      const wide = keep.includes('slice');
      out.shapes.push({ x: left, y, w: wide ? w : (bw / bh) * h, h, d, box: wide ? `${from} 0 ${seen} ${bh}` : `0 0 ${bw} ${bh}`, stretch: false });
    }
  }
}

/* ---------- maths inside ordinary text ---------- */

export type Part = { text: string } | { tex: string; display: boolean; raw: string };

/**
 * Splits a text at its formulas: $…$, $$…$$, \(…\) and \[…\]. A dollar sign is only a dollar sign when a space follows
 * it, or comes before the next one, or a digit follows that one: "$5 and $6" is money.
 */
export const partsOf = (text: string): Part[] => {
  const parts: Part[] = [];
  let at = 0;
  const pattern = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$(?=\S)((?:\\\$|[^$])*?[^\s$\\]|\\[^\s$])\$(?!\d)/g;
  for (const m of text.matchAll(pattern)) {
    if (m.index > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ tex: (m[1] ?? m[2] ?? m[3] ?? m[4]).trim(), display: m[1] !== undefined || m[2] !== undefined, raw: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
};
export const hasMaths = (text: string) => /\$|\\\(|\\\[/.test(text) && partsOf(text).some((p) => 'tex' in p);

/* ---------- a formula too long for its line ---------- */

const JOINS = new Set(
  ('= < > + - , ; \\le \\leq \\leqslant \\ge \\geq \\geqslant \\ne \\neq \\equiv \\approx \\sim \\to \\rightarrow \\longrightarrow \\Rightarrow \\Longrightarrow \\implies ' +
    '\\leftrightarrow \\Leftrightarrow \\iff \\longleftrightarrow \\leftarrow \\Leftarrow \\land \\wedge \\lor \\vee \\cup \\cap \\cdot \\times \\oplus \\in \\subset \\subseteq \\mid \\pm').split(' '),
);
const SPACES = new Set(['\\quad', '\\qquad', '\\ ', '\\;', '~']);
/** A style that holds for everything after it, and so for every piece. */
const STYLE = /^\s*(\\(?:displaystyle|textstyle|rm|bf|it|tt|sf)(?![a-zA-Z])\s*)+/;

/**
 * Cuts a formula where a line may end: after "=", "+", "," and the like, and between the words of a text in it.
 * Never inside a fraction, a root, a table or brackets that grow with what they hold. One piece when there is no such place.
 * `deep`: inside how many ordinary brackets a line may end, so that "(u, v)" stays together where it can.
 */
export const piecesOf = (tex: string, deep = Infinity): string[] => {
  const style = tex.match(STYLE)?.[0] ?? '';
  const pieces: string[] = [];
  let now = '';
  let depth = 0;
  let inside = 0; // ordinary brackets around this place
  let before = ''; // the token before this one
  // An empty group after a sign keeps the space the sign would have had.
  const cut = (sign = false) => {
    if (now.trim()) pieces.push(style + now + (sign ? '{}' : ''));
    now = '';
  };
  const body = tex.slice(style.length);
  const tokens = body.match(/\\(?:begin|end)\s*\{[^}]*\}|\\(?:left|right)\s*(?:\\[a-zA-Z]+|\\.|.)|\\(?:text|textbf|textit|mathrm|texttt)\s*\{[^{}$\\]*\}|\\[a-zA-Z]+|\\.|\s+|./gsu) ?? [];
  for (const [i, token] of tokens.entries()) {
    const words = depth === 0 && inside <= deep && !/[_^]$/.test(before) ? token.match(/^(\\text(?:bf|it|tt)?)\s*\{(.* .*)\}$/s) : null;
    if (words) {
      for (const [, word] of words[2].matchAll(/(\s*\S+\s*|\s+)/g)) {
        now += `${words[1]}{${word}}`;
        if (/\s$/.test(word)) cut();
      }
      before = token;
      continue;
    }
    now += token;
    if (/^\\begin|^\\left(?![a-zA-Z])/.test(token) || token === '{') depth++;
    else if (/^\\end|^\\right(?![a-zA-Z])/.test(token) || token === '}') depth--;
    if (/^\s+$/.test(token)) continue;
    if (/^([([]|\\[{]|\\langle)$/.test(token)) inside++;
    else if (/^([)\]]|\\}|\\rangle)$/.test(token)) inside = Math.max(0, inside - 1);
    const sign = JOINS.has(token);
    // In "= -1" the minus belongs to the number, in "x^+" the plus to the x, and "1,000" is one number.
    const alone = !before || JOINS.has(before) || /^[(\[_^]$|^\\[{(]$/.test(before);
    if (depth === 0 && inside <= deep && ((sign && !alone && !(token === ',' && /^\d/.test(tokens[i + 1] ?? ''))) || SPACES.has(token))) cut(sign);
    before = token;
  }
  cut();
  // A sign with nothing after it needs no line of its own.
  return pieces.length > 1 ? pieces : [tex];
};
