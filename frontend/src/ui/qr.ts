/*
 * Draws a text as a QR code: one row of true (dark) and false per line. Byte mode, error correction M, up to 213 bytes,
 * which is far more than a UPI link needs. Follows ISO/IEC 18004. No part of React is used here.
 */

/** For versions 1 to 10: error correction words per block, then [number of blocks, data words in each] groups. */
const BLOCKS: [number, [number, number][]][] = [
  [10, [[1, 16]]],
  [16, [[1, 28]]],
  [26, [[1, 44]]],
  [18, [[2, 32]]],
  [24, [[2, 43]]],
  [16, [[4, 27]]],
  [18, [[4, 31]]],
  [22, [[2, 38], [2, 39]]],
  [22, [[3, 36], [2, 37]]],
  [26, [[4, 43], [1, 44]]],
];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

/** Multiplication in the field the error correction uses. */
const mul = (a: number, b: number) => {
  let r = 0;
  for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
  return r & 255;
};
const correction = (data: number[], n: number) => {
  // The generator polynomial, without its leading 1.
  const gen = [...Array<number>(n - 1).fill(0), 1];
  let root = 1;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) gen[j] = mul(gen[j], root) ^ (gen[j + 1] ?? 0);
    root = mul(root, 2);
  }
  const rest = Array<number>(n).fill(0);
  for (const d of data) {
    const lead = d ^ rest.shift()!;
    rest.push(0);
    gen.forEach((g, i) => (rest[i] ^= mul(g, lead)));
  }
  return rest;
};
const utf8 = (text: string) => [...unescape(encodeURIComponent(text))].map((ch) => ch.charCodeAt(0));

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** How hard a pattern is to read; the mask with the lowest is used. */
const penalty = (m: boolean[][]) => {
  const n = m.length;
  let sum = 0;
  let dark = 0;
  const lines = [...m, ...m.map((_, x) => m.map((row) => row[x]))];
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) sum += run - 2;
        run = 1;
      }
    }
    const text = line.map((d) => (d ? '1' : '0')).join('');
    for (const bad of ['10111010000', '00001011101']) for (let i = text.indexOf(bad); i >= 0; i = text.indexOf(bad, i + 1)) sum += 40;
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (m[y][x]) dark++;
      if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) sum += 3;
    }
  }
  return sum + Math.floor(Math.abs((dark / (n * n)) * 20 - 10)) * 10;
};

export function qr(text: string): boolean[][] {
  const bytes = utf8(text);
  const room = (v: number) => BLOCKS[v - 1][1].reduce((sum, [count, size]) => sum + count * size, 0);
  const lengthBits = (v: number) => (v < 10 ? 8 : 16);
  let version = 1;
  while (version <= 10 && 4 + lengthBits(version) + bytes.length * 8 > room(version) * 8) version++;
  if (version > 10) throw new Error('Too long for a QR code');

  // The data, padded to the size of the version.
  let bits = `0100${bytes.length.toString(2).padStart(lengthBits(version), '0')}${bytes.map((b) => b.toString(2).padStart(8, '0')).join('')}`;
  bits += '0'.repeat(Math.min(4, room(version) * 8 - bits.length));
  bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const words = bits.match(/.{8}/g)!.map((b) => parseInt(b, 2));
  for (let pad = 0xec; words.length < room(version); pad ^= 0xec ^ 0x11) words.push(pad);

  // Split in blocks, each with its correction, and woven together.
  const [ecc, groups] = BLOCKS[version - 1];
  const blocks: number[][] = [];
  for (const [count, size] of groups) for (let i = 0; i < count; i++) blocks.push(words.splice(0, size));
  const fixes = blocks.map((b) => correction(b, ecc));
  const weave = (list: number[][]) => Array.from({ length: Math.max(...list.map((b) => b.length)) }, (_, i) => list.flatMap((b) => (i < b.length ? [b[i]] : []))).flat();
  const stream = [...weave(blocks), ...weave(fixes)].map((w) => w.toString(2).padStart(8, '0')).join('');

  const n = version * 4 + 17;
  const grid = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const fixed = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const put = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    grid[y][x] = dark;
    fixed[y][x] = true;
  };
  for (let i = 0; i < n; i++) {
    put(6, i, i % 2 === 0);
    put(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const far = Math.max(Math.abs(dx), Math.abs(dy));
        put(cx + dx, cy + dy, far !== 2 && far !== 4);
      }
    }
  }
  const at = ALIGN[version - 1];
  const end = at.length - 1;
  at.forEach((cx, i) =>
    at.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === end) || (i === end && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) put(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }),
  );
  const format = (mask: number) => {
    // Level M is 00, so only the mask is in it.
    let rest = mask;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
    const code = ((mask << 10) | rest) ^ 0x5412;
    const bit = (i: number) => ((code >> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) put(8, i, bit(i));
    put(8, 7, bit(6));
    put(8, 8, bit(7));
    put(7, 8, bit(8));
    for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) put(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) put(8, n - 15 + i, bit(i));
    put(8, n - 8, true);
  };
  format(0);
  if (version >= 7) {
    let rest = version;
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >> 11) * 0x1f25);
    const code = (version << 12) | rest;
    for (let i = 0; i < 18; i++) {
      const dark = ((code >> i) & 1) === 1;
      put(n - 11 + (i % 3), Math.floor(i / 3), dark);
      put(Math.floor(i / 3), n - 11 + (i % 3), dark);
    }
  }

  // The stream goes up and down in pairs of columns, from the right.
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - step : step;
      for (const x of [right, right - 1]) if (!fixed[y][x]) grid[y][x] = stream[k++] === '1';
    }
  }
  let best = grid;
  let least = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    format(mask);
    const tried = grid.map((row, y) => row.map((dark, x) => (fixed[y][x] ? dark : dark !== MASKS[mask](x, y))));
    const score = penalty(tried);
    if (score < least) [best, least] = [tried, score];
  }
  return best;
}
