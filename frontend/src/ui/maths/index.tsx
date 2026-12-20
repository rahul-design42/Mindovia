import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import * as Font from 'expo-font';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';

import { T } from '@/ui/kit';
import { c, type Weight } from '@/ui/theme';
import { hasMaths, type Laid, layout, partsOf } from './layout';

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

function Formula({ laid, size, color, max }: { laid: Laid; size: number; color: string; max?: number }) {
  const ready = useMathFonts();
  // A formula wider than the screen is made smaller, as far as it stays readable.
  const em = max && laid.w * size > max ? Math.max(size * 0.45, max / laid.w) : size;
  const w = laid.w * em;
  const up = laid.up * em;
  const x = (v: number) => (v + EDGE) * em;
  const y = (v: number) => (v + EDGE + laid.up) * em;
  return (
    <View style={{ width: w, height: up + laid.down * em }}>
      {/* The bottom of this box is the line the words stand on. */}
      <View style={{ height: up }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: -EDGE * em, top: -EDGE * em, width: w + 2 * EDGE * em, height: up + (laid.down + 2 * EDGE) * em }}>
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

type Item = { word: string } | { laid: Laid };
/** Things that stand together with no space between them, and so stay on one line. */
type Group = { items: Item[]; space: boolean };
type Block = { groups: Group[] } | { shown: Laid };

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
        blocks.push({ shown: laid });
      } else add({ laid });
      continue;
    }
    // A formula that cannot be read is shown as it was typed.
    for (const piece of ('tex' in part ? part.raw : part.text).split(/(\n|[^\S\n]+)/)) {
      if (!piece) continue;
      if (piece === '\n') endLine();
      else if (/^\s/.test(piece)) {
        if (open) (open as Group).space = true;
        open = null;
      } else add({ word: piece });
    }
  }
  endLine();
  return blocks;
};

type WordsProps = { children: string; size?: number; lh?: number; w?: Weight; color?: string; lines?: number };
/** A text as people wrote it, with everything between $ signs drawn as maths. Without any it is ordinary text. */
export function Words({ children: text, ...p }: WordsProps) {
  return hasMaths(text) ? <Mixed text={text} {...p} /> : <T {...p}>{text}</T>;
}

function Mixed({ text, size = 16, lh = 22, w = 500, color = c.ink, lines }: Omit<WordsProps, 'children'> & { text: string }) {
  const [room, setRoom] = useState(0);
  const blocks = useMemo(() => blocksOf(text), [text]);
  const em = size * 1.12;
  return (
    <View
      accessible
      accessibilityLabel={text}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
      style={[{ alignSelf: 'stretch', gap: 4 }, lines ? { maxHeight: lines * lh * 1.25, overflow: 'hidden' } : null]}
    >
      {blocks.map((b, i) =>
        'shown' in b ? (
          <View key={i} style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Formula laid={b.shown} size={em * 1.05} color={color} max={room} />
          </View>
        ) : (
          <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', rowGap: 3 }}>
            {b.groups.map((g, j) => (
              <View key={j} style={{ flexDirection: 'row', alignItems: 'baseline', maxWidth: '100%', marginRight: g.space ? size * 0.26 : 0 }}>
                {g.items.map((it, n) =>
                  'word' in it ? (
                    <T key={n} size={size} lh={lh} w={w} color={color} style={{ flexShrink: 1 }}>
                      {it.word}
                    </T>
                  ) : (
                    <Formula key={n} laid={it.laid} size={em} color={color} max={room} />
                  ),
                )}
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
}
