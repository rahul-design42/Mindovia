import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { Col, Press, Run, T, Tile } from './kit';
import { useReveal } from './keyboard';
import { c, font, shadow } from './theme';

/** A row of boxes (six, or eight for join codes) backed by one hidden text input, so paste and SMS autofill work. */
export function CodeInput({
  label,
  initial = '',
  length = 6,
  numeric,
  onChange,
}: {
  label: string;
  initial?: string;
  length?: number;
  numeric?: boolean;
  onChange?: (code: string) => void;
}) {
  const [code, setCode] = useState(initial);
  const reveal = useReveal();
  const change = (raw: string) => {
    const next = raw
      .toUpperCase()
      .replace(numeric ? /[^0-9]/g : /[^A-Z0-9]/g, '')
      .slice(0, length);
    setCode(next);
    onChange?.(next);
  };
  return (
    <View style={[s.code, length > 6 && { gap: 5 }]}>
      {Array.from({ length }, (_, i) => (
        <View key={i} style={[s.box, length > 6 && s.boxSmall, i === code.length && [s.boxNext, shadow(3)]]}>
          <T size={length > 6 ? 22 : 28} w={800}>
            {code[i] ?? ''}
          </T>
        </View>
      ))}
      <TextInput
        value={code}
        onChangeText={change}
        onFocus={reveal}
        accessibilityLabel={label}
        style={s.hidden}
        caretHidden
        keyboardType={numeric ? 'number-pad' : 'default'}
        autoCapitalize="characters"
        autoCorrect={false}
        textContentType={numeric ? 'oneTimeCode' : 'none'}
        autoComplete={numeric ? 'one-time-code' : 'off'}
      />
    </View>
  );
}

/** Minus and plus buttons around a mark, kept between 0 and `max`. */
export function MarkStepper({ initial, max, onChange }: { initial: number; max: number; onChange?: (mark: number) => void }) {
  const [mark, setMark] = useState(initial);
  // An essay of 125 marks would take a tap for each.
  const step = max > 30 ? 5 : max % 1 ? 0.5 : 1;
  const move = (by: number) => {
    const next = Math.min(max, Math.max(0, mark + by));
    setMark(next);
    onChange?.(next);
  };
  return (
    <>
      <Press label="Fewer marks" onPress={() => move(-step)} style={[s.step, shadow(3)]}>
        <T size={24} w={800} center>
          −
        </T>
      </Press>
      <T size={30} lh={36} w={800} center style={s.mark}>
        {mark}
        <Run size={17} w={700} color={c.soft}>{` / ${max}`}</Run>
      </T>
      <Press label="More marks" onPress={() => move(step)} style={[s.step, shadow(3)]}>
        <T size={24} w={800} center>
          +
        </T>
      </Press>
    </>
  );
}

/** Large radio choices with an icon and a line of explanation. */
export function RadioCards({
  label,
  items,
  initial,
  onChange,
}: {
  label: string;
  items: { icon: IconName; title: string; note: string }[];
  initial: number;
  onChange?: (i: number) => void;
}) {
  const [at, setAt] = useState(initial);
  return (
    <Col gap={10} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {items.map((it, i) => {
        const on = i === at;
        return (
          <Press
            key={it.title}
            row
            gap={12}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              setAt(i);
              onChange?.(i);
            }}
            style={[s.radio, on && [{ backgroundColor: c.yellow }, shadow(4)]]}
          >
            <Tile size={46}>
              <Icon name={it.icon} />
            </Tile>
            <Col flex>
              <T size={17} w={800}>
                {it.title}
              </T>
              <T size={14} lh={18} w={600} color={on ? c.ink : c.soft} lines={1}>
                {it.note}
              </T>
            </Col>
            <Tile size={26} radius={13}>
              {on ? <View style={s.dot} /> : null}
            </Tile>
          </Press>
        );
      })}
    </Col>
  );
}

/** Green square tick. Controlled by the parent. */
export function CheckMark({ on, size = 28 }: { on: boolean; size?: number }) {
  return (
    <Tile size={size} radius={8} bg={on ? c.green : c.white}>
      {on ? <Icon name="check" size={size === 28 ? 16 : 18} stroke={3.5} /> : null}
    </Tile>
  );
}

export function CheckLine({ title, on, onChange }: { title: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => onChange(!on)} style={s.checkLine}>
      <CheckMark on={on} size={30} />
      <T size={17} w={700} style={{ flexShrink: 1 }}>
        {title}
      </T>
    </Pressable>
  );
}

const border = { borderWidth: 2.5, borderColor: c.ink, backgroundColor: c.white } as const;
const s = StyleSheet.create({
  code: { flexDirection: 'row', gap: 8 },
  box: { ...border, flex: 1, height: 58, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  /** Eight in a row still fit a narrow phone. */
  boxSmall: { height: 50, borderRadius: 11 },
  boxNext: { backgroundColor: c.yellow },
  hidden: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.02,
    color: 'transparent',
    fontFamily: font[800],
    outlineWidth: 0,
  },
  step: { ...border, width: 44, height: 44, borderRadius: 12, justifyContent: 'center' },
  mark: { minWidth: 74 },
  radio: { ...border, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.ink },
  checkLine: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
