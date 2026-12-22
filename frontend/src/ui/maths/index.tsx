import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, Text as Plain, useWindowDimensions, View } from 'react-native';
import * as Font from 'expo-font';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';

import { T } from '@/ui/kit';
import { c, type Weight } from '@/ui/theme';
import { hasMaths, type Laid, layout, partsOf, piecesOf } from './layout';

export { hasMaths };

/* ---------- the fonts, loaded the first time a formula is shown ---------- */

const FONTS = {
  'KaTeX_Main-Regular': require('katex/dist/fonts/KaTeX_Main-Regular.ttf'),
  'KaTeX_Main-Bold': require('katex/dist/fonts/KaTeX_Main-Bold.ttf'),
  'KaTeX_Main-Italic': require('katex/dist/fonts/KaTeX_Main-Italic.ttf'),
  'KaTeX_Math-Italic': require('katex/dist/fonts/KaTeX_Math-Italic.ttf'),
  'KaTeX_Math-BoldItalic': require('katex/dist/fonts/KaTeX_Math-BoldItalic.ttf'),
  'KaTeX_AMS-Regular': require('katex/dist/fonts/KaTeX_AMS-Regular.ttf'),
  'KaTeX_Caligraphic-Regular': require('katex/dist/fonts/KaTeX_Caligraphic-Regular.ttf'),
  'KaTeX_Script-Regular': require('katex/dist/fonts/KaTeX_Script-Regular.ttf'),
  'KaTeX_SansSerif-Regular': require('katex/dist/fonts/KaTeX_SansSerif-Regular.ttf'),
  'KaTeX_Typewriter-Regular': require('katex/dist/fonts/KaTeX_Typewriter-Regular.ttf'),
  'KaTeX_Size1-Regular': require('katex/dist/fonts/KaTeX_Size1-Regular.ttf'),
  'KaTeX_Size2-Regular': require('katex/dist/fonts/KaTeX_Size2-Regular.ttf'),
  'KaTeX_Size3-Regular': require('katex/dist/fonts/KaTeX_Size3-Regular.ttf'),
  'KaTeX_Size4-Regular': require('katex/dist/fonts/KaTeX_Size4-Regular.ttf'),
};
let loaded = false;
let loading: Promise<void> | null = null;
const loadFonts = () =>
  (loading ??= Font.loadAsync(FONTS).then(
    () => {
      loaded = true;
    },
    () => {
      loading = null; // tried again with the next formula
    },
  ));
function useMathFonts() {
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    if (ready) return;
    let here = true;
    void loadFonts().then(() => here && loaded && setReady(true));
    return () => {
      here = false;
    };
  }, [ready]);
  return ready;
}

/* ---------- one formula ---------- */

const known = new Map<string, Laid | null>();
const laidOut = (tex: string, display: boolean) => {
  const key = `${display ? 'D' : 'I'}${tex}`;
  if (!known.has(key)) {
    if (known.size > 500) known.clear();
    known.set(key, layout(tex, display));
  }
  return known.get(key)!;
};
/** Can this be shown? */
export const readable = (tex: string) => !!tex.trim() && !!laidOut(tex.trim(), false);

/** Room around a formula for strokes that reach a little past their box. In em. */
const EDGE = 0.12;

/** The pieces of a formula that is too long for a line of `most` em, or null if it has to stay whole. */
const inPieces = new Map<string, Laid[] | null>();
const cutAt = (tex: string, display: boolean, deep: number) => {
  const key = `${display ? 'D' : 'I'}${deep}${tex}`;
  if (!inPieces.has(key)) {
    if (inPieces.size > 500) inPieces.clear();
    const pieces = piecesOf(tex, deep).map((p) => laidOut(p, display));
    inPieces.set(key, pieces.length > 1 && pieces.every((p) => !!p) ? (pieces as Laid[]) : null);
  }
  return inPieces.get(key)!;
};
const piecesLaid = (tex: string, display: boolean, most: number) => {
  // Outside all brackets if that is enough, otherwise one bracket deeper at a time.
  for (const deep of [0, 1, 2, 3]) {
    const pieces = cutAt(tex, display, deep);
    if (pieces?.every((p) => p.w <= most)) return pieces;
  }
  return cutAt(tex, display, 9);
};

/** How small a formula may be drawn. One that is still too wide, such as a large table, is moved sideways instead. */
const SMALLEST = 0.7;

/**
 * How far below the middle of a line of words the words stand, in parts of the size of the letters: from the measures of
 * Baloo 2 (1.078 up, 0.524 down). Lines are centred with it, and never aligned by `alignItems: 'baseline'`: the phone's
 * layout engine then takes a line of formulas inside a box for almost no height, and they stood outside their option
 * until something was pressed. A browser does not show this.
 */
const STAND = (1.078 - 0.524) / 2;

/** `stand`: in a line with words, how far below its middle they stand. The formula then gets a box with that line in the right place. */
function Formula({ laid, size, color, max, stand }: { laid: Laid; size: number; color: string; max?: number; stand?: number }) {
  const ready = useMathFonts();
  // A formula wider than the screen is made smaller, as far as it stays readable.
  const em = max && laid.w * size > max ? Math.max(size * SMALLEST, max / laid.w) : size;
  const w = laid.w * em;
  const up = laid.up * em;
  const x = (v: number) => (v + EDGE) * em;
  const y = (v: number) => (v + EDGE + laid.up) * em;
  const down = laid.down * em;
  const half = stand === undefined ? 0 : Math.max(up - stand, down + stand);
  const top = stand === undefined ? 0 : half + stand - up;
  return (
    <View style={{ width: w, height: stand === undefined ? up + down : 2 * half }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: -EDGE * em, top: top - EDGE * em, width: w + 2 * EDGE * em, height: up + down + 2 * EDGE * em }}>
        {ready ? (
          <Svg width={w + 2 * EDGE * em} height={up + (laid.down + 2 * EDGE) * em}>
            {laid.glyphs.map((g, i) => (
              <SvgText key={i} x={x(g.x)} y={y(g.y)} fontSize={g.size * em} fontFamily={`KaTeX_${g.font}`} fill={color}>
                {g.text}
              </SvgText>
            ))}
            {laid.bars.map((b, i) => (
              <Rect key={`b${i}`} x={x(b.x)} y={y(b.y)} width={b.w * em} height={Math.max(1, b.h * em)} fill={color} />
            ))}
            {laid.frames.map((b, i) => (
              <Rect key={`f${i}`} x={x(b.x)} y={y(b.y)} width={b.w * em} height={b.h * em} fill="none" stroke={color} strokeWidth={Math.max(1, 0.04 * em)} />
            ))}
          </Svg>
        ) : null}
        {laid.shapes.map((p, i) => (
          <Svg
            key={`s${i}`}
            style={{ position: 'absolute', left: x(p.x), top: y(p.y) }}
            width={Math.max(1, p.w * em)}
            height={Math.max(1, p.h * em)}
            viewBox={p.box}
            preserveAspectRatio={p.stretch ? 'none' : 'xMinYMin'}
          >
            <Path d={p.d} fill={color} />
          </Svg>
        ))}
      </View>
    </View>
  );
}

/* ---------- text with formulas in it ---------- */

type Item = { word: string } | { laid: Laid; tex: string };
/** Things that stand together with no space between them, and so stay on one line. */
type Group = { items: Item[]; space: boolean };
type Block = { groups: Group[] } | { shown: Laid; tex: string };

const blocksOf = (text: string): Block[] => {
  const blocks: Block[] = [];
  let groups: Group[] = [];
  let open: Group | null = null;
  const add = (item: Item) => {
    if (!open) groups.push((open = { items: [], space: false }));
    open.items.push(item);
  };
  const endLine = () => {
    if (groups.length) blocks.push({ groups });
    groups = [];
    open = null;
  };
  for (const part of partsOf(text)) {
    const laid = 'tex' in part ? laidOut(part.tex, part.display) : null;
    if ('tex' in part && laid) {
      if (part.display) {
        endLine();
        blocks.push({ shown: laid, tex: part.tex });
      } else add({ laid, tex: part.tex });
      continue;
    }
    // A formula that cannot be read is shown as it was typed.
    for (const piece of ('tex' in part ? part.raw : part.text).split(/(\n|[^\S\n]+)/)) {
      if (!piece) continue;
      if (piece === '\n') endLine();
      else if (/^\s/.test(piece)) {
        if (open) (open as Group).space = true;
        open = null;
      } else add({ word: dollars(piece) });
    }
  }
  endLine();
  return blocks;
};

/** The groups of a line with every formula wider than the line cut into pieces, which then wrap as words do. */
const fitting = (groups: Group[], em: number, room: number): Group[] =>
  groups.flatMap((g) => {
    if (!g.items.some((it) => 'laid' in it && it.laid.w * em > room)) return [g];
    const out: Group[] = [{ items: [], space: false }];
    for (const it of g.items) {
      const pieces = 'laid' in it && it.laid.w * em > room ? piecesLaid(it.tex, false, room / em) : null;
      if (!pieces) out[out.length - 1].items.push(it);
      else
        pieces.forEach((laid, i) => {
          if (i) out.push({ items: [], space: false });
          out[out.length - 1].items.push({ laid, tex: '' });
        });
    }
    out[out.length - 1].space = g.space;
    return out;
  });

/* ---------- program code: lines between three backticks ---------- */

const FENCE = /^```[^\n]*\n([\s\S]*?)\n?```[ \t]*$/gm;
const hasCode = (text: string) => text.includes('```');
/** A text cut into what stands between the pieces of code, and the code. */
const codeParts = (text: string) => {
  const parts: { code: boolean; text: string }[] = [];
  let at = 0;
  for (const m of text.matchAll(FENCE)) {
    const before = text.slice(at, m.index).replace(/^\n|\n$/g, '');
    if (before.trim()) parts.push({ code: false, text: before });
    parts.push({ code: true, text: m[1] });
    at = m.index + m[0].length;
  }
  const rest = text.slice(at).replace(/^\n/, '');
  if (rest.trim()) parts.push({ code: false, text: rest });
  return parts;
};
const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
function Code({ text, size }: { text: string; size: number }) {
  return (
    <ScrollView horizontal style={{ alignSelf: 'stretch', borderWidth: 2, borderColor: c.line, borderRadius: 12, backgroundColor: c.cream }} contentContainerStyle={{ padding: 12 }}>
      <Plain selectable style={{ fontFamily: MONO, fontSize: size - 2, lineHeight: Math.round((size - 2) * 1.5), color: c.ink, ...(Platform.OS === 'web' ? ({ whiteSpace: 'pre' } as object) : null) }}>
        {text}
      </Plain>
    </ScrollView>
  );
}

/** `\$` is a dollar sign that begins no formula. */
const dollars = (text: string) => text.replace(/\\\$/g, '$');

type WordsProps = { children: string; size?: number; lh?: number; w?: Weight; color?: string; lines?: number; /** Formulas on a line of their own begin at the left instead of standing in the middle. */ left?: boolean };
/** A text as people wrote it, with everything between $ signs drawn as maths. Without any it is ordinary text. */
export function Words({ children: text, ...p }: WordsProps) {
  if (hasCode(text) && !p.lines) {
    return (
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        {codeParts(text).map((part, i) => (part.code ? <Code key={i} text={part.text} size={p.size ?? 16} /> : <Words key={i} {...p}>{part.text}</Words>))}
      </View>
    );
  }
  if (hasMaths(text)) return <Mixed text={text} {...p} />;
  const { left: _, ...plain } = p;
  return <T {...plain}>{dollars(text)}</T>;
}

function Mixed({ text, size = 16, lh = 22, w = 500, color = c.ink, lines, left }: Omit<WordsProps, 'children'> & { text: string }) {
  const { width } = useWindowDimensions();
  // Until the place is measured, a guess on the small side: nothing may stand outside its box, not even for a moment.
  const [measured, setRoom] = useState(0);
  const room = measured || Math.max(160, width - 140);
  const blocks = useMemo(() => blocksOf(text), [text]);
  const em = size * 1.12;
  // Words and formulas with no space between them stay on one line, unless they are longer than one.
  const long = (g: Group) => g.items.length > 1 && g.items.reduce((n, it) => n + ('word' in it ? it.word.length * size * 0.6 : Math.min(room, it.laid.w * em)), 0) > room;
  return (
    <View
      accessible
      accessibilityLabel={text}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
      style={[{ alignSelf: 'stretch', gap: 4 }, lines ? { maxHeight: lines * lh * 1.25, overflow: 'hidden' } : null]}
    >
      {blocks.map((b, i) => {
        if ('shown' in b) {
          const tooWide = b.shown.w * em * 1.05 * SMALLEST > room;
          const pieces = tooWide ? piecesLaid(b.tex, true, room / (em * 1.05)) : null;
          return pieces ? (
            <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: left ? 'flex-start' : 'center', rowGap: 4, paddingVertical: left ? 2 : 6 }}>
              {pieces.map((laid, n) => (
                <Fit key={n} laid={laid} size={em * 1.05} color={color} room={room} stand={size * STAND} />
              ))}
            </View>
          ) : (
            <View key={i} style={{ alignItems: left ? 'flex-start' : 'center', paddingVertical: left ? 2 : 6 }}>
              <Fit laid={b.shown} size={em * 1.05} color={color} room={room} />
            </View>
          );
        }
        return (
          <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 3 }}>
            {fitting(b.groups, em, room).map((g, j) => (
              <View key={j} style={{ flexDirection: 'row', flexWrap: long(g) ? 'wrap' : 'nowrap', alignItems: 'center', maxWidth: '100%', marginRight: g.space ? size * 0.26 : 0 }}>
                {g.items.map((it, n) =>
                  'word' in it ? (
                    <T key={n} size={size} lh={lh} w={w} color={color} style={{ flexShrink: 1, maxWidth: '100%' }}>
                      {it.word}
                    </T>
                  ) : (
                    <Fit key={n} laid={it.laid} size={em} color={color} room={room} stand={size * STAND} />
                  ),
                )}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

/** A formula in the room there is. One that would become too small to read keeps its size and is moved sideways. */
function Fit({ laid, size, color, room, stand }: { laid: Laid; size: number; color: string; room: number; stand?: number }) {
  const formula = <Formula laid={laid} size={size} color={color} max={room} stand={stand} />;
  if (laid.w * size * SMALLEST <= room) return formula;
  return (
    <ScrollView horizontal style={{ width: room, flexGrow: 0 }} contentContainerStyle={{ paddingVertical: EDGE * size, paddingRight: 4 }}>
      {formula}
    </ScrollView>
  );
}
