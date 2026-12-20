import { useEffect, useRef, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Field, IconButton, Press, Row, T, Tabs } from '@/ui/kit';
import { c, font } from '@/ui/theme';
import { hasMaths, readable, Words } from '.';
import { partsOf } from './layout';

/** Keys of the maths sheet. What each shows, and what it writes: | is where the writing goes on, {} is a box to fill. */
const KEYS: [string, [string, string][]][] = [
  [
    'Basic',
    [
      ['\\frac{a}{b}', '\\frac{|}{}'],
      ['x^2', '^{|}'],
      ['x_1', '_{|}'],
      ['\\sqrt{x}', '\\sqrt{|}'],
      ['\\sqrt[3]{x}', '\\sqrt[|]{}'],
      ['(x)', '\\left(|\\right)'],
      ['|x|', '\\left|¦\\right|'],
      ['90^\\circ', '^\\circ '],
      ['+', '+'],
      ['-', '-'],
      ['\\times', '\\times '],
      ['\\div', '\\div '],
      ['\\pm', '\\pm '],
      ['=', '='],
      ['\\ne', '\\ne '],
      ['<', '<'],
      ['>', '>'],
      ['\\le', '\\le '],
      ['\\ge', '\\ge '],
      ['\\approx', '\\approx '],
    ],
  ],
  [
    'Greek',
    ['\\alpha', '\\beta', '\\gamma', '\\delta', '\\theta', '\\lambda', '\\mu', '\\pi', '\\rho', '\\sigma', '\\tau', '\\phi', '\\omega', '\\epsilon', '\\eta', '\\Delta', '\\Omega', '\\Sigma', '\\Phi', '\\infty'].map(
      (k) => [k, `${k} `] as [string, string],
    ),
  ],
  [
    'More',
    [
      ['\\int', '\\int '],
      ['\\int_a^b', '\\int_{|}^{}'],
      ['\\sum', '\\sum_{|}^{}'],
      ['\\lim', '\\lim_{|\\to }'],
      ['\\frac{d}{dx}', '\\frac{d}{dx}'],
      ['\\partial', '\\partial '],
      ['\\sin', '\\sin '],
      ['\\cos', '\\cos '],
      ['\\tan', '\\tan '],
      ['\\log_a', '\\log_{|}'],
      ['\\vec{a}', '\\vec{|}'],
      ['\\hat{a}', '\\hat{|}'],
      ['\\overline{a}', '\\overline{|}'],
      ['\\binom{n}{r}', '\\binom{|}{}'],
      ['\\begin{bmatrix}a&b\\\\c&d\\end{bmatrix}', '\\begin{bmatrix}| & \\\\ & \\end{bmatrix}'],
      ['\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}', '\\begin{vmatrix}| & \\\\ & \\end{vmatrix}'],
      ['\\to', '\\to '],
      ['\\rightleftharpoons', '\\rightleftharpoons '],
      ['\\Rightarrow', '\\Rightarrow '],
      ['\\text{abc}', '\\text{|}'],
    ],
  ],
  [
    'Sets',
    ['\\in', '\\notin', '\\subset', '\\subseteq', '\\cup', '\\cap', '\\emptyset', '\\forall', '\\exists', '\\angle', '\\triangle', '\\perp', '\\parallel', '\\cong', '\\sim', '\\therefore', '\\because', '\\mathbb{R}', '\\mathbb{Z}', '\\mathbb{N}'].map(
      (k) => [k, `${k} `] as [string, string],
    ),
  ],
];

/** Where the cursor stands after typing: at the end of what is new. Not every device says so by itself. */
const cursorAfter = (was: string, now: string) => {
  let same = 0;
  while (same < was.length && same < now.length && was[was.length - 1 - same] === now[now.length - 1 - same]) same++;
  return now.length - same;
};

type Place = { start: number; end: number; tex: string };

/** Builds one formula. `onDone` gets it without its $ signs. */
function MathSheet({ start, onDone, onClose }: { start: string; onDone: (tex: string) => void; onClose: () => void }) {
  const { top, bottom } = useSafeAreaInsets();
  const [tex, setTex] = useState(start);
  const [group, setGroup] = useState(0);
  // Set only to move the cursor: otherwise the input keeps its own.
  const [move, setMove] = useState<{ start: number; end: number }>();
  const at = useRef({ start: start.length, end: start.length });
  const input = useRef<TextInput>(null);
  // The phone's keyboard lies over the sheet, so the sheet ends above it.
  const [keys, setKeys] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const up = Keyboard.addListener('keyboardDidShow', (e) => setKeys(e.endCoordinates.height));
    const down = Keyboard.addListener('keyboardDidHide', () => setKeys(0));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);
  const go = (n: number) => {
    input.current?.focus();
    at.current = { start: n, end: n };
    setMove({ start: n, end: n });
  };
  const press = (put: string) => {
    const { start: a, end: b } = at.current;
    const mark = put.includes('¦') ? '¦' : '|';
    const spot = put.indexOf(mark);
    const marked = tex.slice(a, b);
    // What was selected goes into the first box.
    const text = spot < 0 ? put : put.slice(0, spot) + marked + put.slice(spot + 1);
    setTex(tex.slice(0, a) + text + tex.slice(b));
    go(a + (spot < 0 ? text.length : spot + marked.length));
  };
  /** To the next empty box, or past the end of this one. */
  const next = () => {
    const from = at.current.end;
    const empty = tex.indexOf('{}', from);
    if (empty >= 0) return go(empty + 1);
    const close = tex.slice(from).search(/[}\]]|\\right/);
    go(close < 0 ? tex.length : from + close + (tex.startsWith('\\right', from + close) ? 7 : 1));
  };
  const ok = readable(tex);
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', paddingTop: top + 12, paddingBottom: Math.max(bottom, keys) + 12, paddingHorizontal: 12 }}>
        <Pressable accessible={false} onPress={onClose} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
        <Card lift={5} gap={12} style={{ width: '100%', maxWidth: 560, alignSelf: 'center', flexShrink: 1 }}>
          <Row gap={10}>
            <T size={20} lh={26} w={800} heading style={{ flex: 1 }}>
              Maths
            </T>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </Row>
          <View style={{ minHeight: 64, justifyContent: 'center', borderRadius: 14, backgroundColor: c.cream, padding: 12 }}>
            {ok ? <Words size={20} lh={28}>{`$${tex.trim()}$`}</Words> : <T color={c.soft} w={600}>{tex.trim() ? 'Not finished yet' : ' '}</T>}
          </View>
          <Row gap={8}>
            <View style={{ flex: 1, borderWidth: 2.5, borderColor: c.ink, borderRadius: 14, paddingHorizontal: 12 }}>
              <TextInput
                ref={input}
                accessibilityLabel="Formula"
                value={tex}
                onChangeText={(v) => {
                  const n = cursorAfter(tex, v);
                  at.current = { start: n, end: n };
                  setMove(undefined);
                  setTex(v);
                }}
                selection={move}
                onSelectionChange={(e) => {
                  at.current = e.nativeEvent.selection;
                  setMove(undefined);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                spellCheck={false}
                maxLength={1000}
                style={[{ minHeight: 46, fontFamily: font[600], fontSize: 16, color: c.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              />
            </View>
            <IconButton icon="next" label="Next box" onPress={next} style={{ borderRadius: 14 }} />
          </Row>
          <Tabs items={KEYS.map(([name]) => name)} onChange={setGroup} />
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            <View key={group} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4, paddingRight: 4 }}>
              {KEYS[group][1].map(([show, put]) => (
                <Press
                  key={show}
                  label={show}
                  onPress={() => press(put)}
                  style={{ minWidth: 58, height: 50, paddingHorizontal: 8, borderWidth: 2, borderColor: c.ink, borderRadius: 12, backgroundColor: c.white, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View pointerEvents="none">
                    <Words size={show.includes('matrix') ? 10 : 16}>{`$${show}$`}</Words>
                  </View>
                </Press>
              ))}
            </View>
          </ScrollView>
          <Button title="Put it in" dark iconRight="check" off={!ok} onPress={() => onDone(tex.trim())} />
        </Card>
      </View>
    </Modal>
  );
}

/** A text field that can hold maths: a key opens the maths sheet, and below the field is how the text will look. */
export function MathField({ value, onChangeText, right, ...p }: Omit<React.ComponentProps<typeof Field>, 'value' | 'onChangeText'> & { value: string; onChangeText: (v: string) => void }) {
  const at = useRef(value.length);
  const [open, setOpen] = useState<Place | null>(null);
  const start = () => {
    // With the cursor inside a formula, that one is changed.
    const cursor = Math.min(at.current, value.length);
    let from = 0;
    for (const part of partsOf(value)) {
      const length = 'tex' in part ? part.raw.length : part.text.length;
      if ('tex' in part && cursor > from && cursor < from + length) return setOpen({ start: from, end: from + length, tex: part.tex });
      from += length;
    }
    setOpen({ start: cursor, end: cursor, tex: '' });
  };
  const done = (tex: string) => {
    const { start: a, end: b } = open!;
    const display = value.startsWith('$$', a) && b > a;
    const sign = display ? '$$' : '$';
    // A digit straight after would make the last sign read as money.
    const text = `${sign}${tex}${sign}${/^\d/.test(value.slice(b)) ? ' ' : ''}`;
    onChangeText(value.slice(0, a) + text + value.slice(b));
    at.current = a + text.length;
    setOpen(null);
  };
  return (
    <View style={{ gap: 8 }}>
      <Field
        {...p}
        value={value}
        onChangeText={(v) => {
          at.current = cursorAfter(value, v);
          onChangeText(v);
        }}
        onSelectionChange={(e) => {
          at.current = e.nativeEvent.selection.start;
        }}
        right={
          <Row gap={8}>
            <Press label={`Maths in ${p.label ?? p.accessibilityLabel ?? 'this text'}`} onPress={start} hitSlop={8}>
              <View pointerEvents="none" style={{ borderWidth: 2, borderColor: c.ink, borderRadius: 9, backgroundColor: c.purple, paddingHorizontal: 5, paddingVertical: 2 }}>
                <Words size={13}>{'$\\sqrt{x}$'}</Words>
              </View>
            </Press>
            {right}
          </Row>
        }
      />
      {hasMaths(value) ? (
        <View style={{ borderLeftWidth: 4, borderColor: c.purple, paddingLeft: 10, paddingVertical: 2 }}>
          <Words size={17} lh={24} w={600}>
            {value}
          </Words>
        </View>
      ) : null}
      {open ? <MathSheet start={open.tex} onDone={done} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
