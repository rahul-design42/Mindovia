import React, { useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { ChunkyButton } from './ChunkyButton';
import { result, tap } from './haptics';
import { daily, subjects } from './sampleData';
import { c, f } from './tokens';

const LETTERS = ['A', 'B', 'C', 'D'];

type OptionState = 'idle' | 'right' | 'wrong' | 'reveal' | 'dim';

function Option({ letter, text, state, onPick }: { letter: string; text: string; state: OptionState; onPick: () => void }) {
  const [box, setBox] = useState({ w: 320, h: 56 });
  const [origin, setOrigin] = useState({ x: 28, y: 28 });
  const spread = useSharedValue(0);
  const filled = state === 'right' || state === 'wrong' || state === 'reveal';

  useEffect(() => {
    spread.set(filled ? withTiming(1, { duration: 380 }) : 0);
  }, [filled, spread]);

  const radius = Math.hypot(box.w, box.h);
  const ink = useAnimatedStyle(() => ({ transform: [{ scale: spread.value }] }));
  const color = state === 'wrong' ? c.wrong : c.right;

  return (
    <Pressable
      disabled={state !== 'idle'}
      accessibilityRole="button"
      accessibilityLabel={`Option ${letter}, ${text}`}
      onLayout={(e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      onPressIn={(e: GestureResponderEvent) => {
        const { locationX, locationY } = e.nativeEvent;
        if (Number.isFinite(locationX)) setOrigin({ x: locationX, y: locationY });
        tap();
      }}
      onPress={onPick}
      style={({ pressed }) => [styles.option, pressed && { transform: [{ scale: 0.98 }] }, state === 'dim' && { opacity: 0.45 }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', width: radius * 2, height: radius * 2, borderRadius: radius, left: origin.x - radius, top: origin.y - radius, backgroundColor: color },
          ink,
        ]}
      />
      <View pointerEvents="none" style={[styles.letter, filled && { backgroundColor: c.white, borderColor: c.white }]}>
        <Text style={[styles.letterText, filled && { color }]}>{state === 'wrong' ? '✕' : filled ? '✓' : letter}</Text>
      </View>
      <Text style={[styles.optionText, filled && { color: c.white }, { pointerEvents: 'none' }]}>{text}</Text>
    </Pressable>
  );
}

interface Props { goalText: string; onAnswered: () => void; onReset: () => void }

export function DailyQuestion({ goalText, onAnswered, onReset }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const turn = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subject = subjects[daily.subject];
  const correct = picked === daily.correct;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    result(i === daily.correct);
    onAnswered();
    timer.current = setTimeout(() => {
      setFlipped(true);
      turn.set(withSpring(1, { damping: 16, stiffness: 110 }));
    }, i === daily.correct ? 850 : 1300);
  };

  const reset = () => {
    turn.set(withTiming(0, { duration: 260 }));
    setFlipped(false);
    setPicked(null);
    onReset();
  };

  const front = useAnimatedStyle(() => ({
    opacity: turn.value < 0.5 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(turn.value, [0, 1], [0, 180])}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: turn.value < 0.5 ? 0 : 1,
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(turn.value, [0, 1], [-180, 0])}deg` }],
  }));

  const stateOf = (i: number): OptionState => {
    if (picked === null) return 'idle';
    if (i === picked) return correct ? 'right' : 'wrong';
    return i === daily.correct ? 'reveal' : 'dim';
  };

  return (
    <View>
      <Animated.View style={[styles.card, front, { pointerEvents: flipped ? 'none' : 'auto' }]}>
        <View style={styles.head}>
          <Text style={styles.title}>Question of the day</Text>
          <View style={[styles.tag, { backgroundColor: subject.tint }]}><Text style={styles.tagText}>{subject.name}</Text></View>
        </View>
        <Text style={styles.question}>{daily.question}</Text>
        <View style={{ gap: 10 }}>
          {daily.options.map((o, i) => (
            <Option key={o} letter={LETTERS[i]} text={o} state={stateOf(i)} onPick={() => pick(i)} />
          ))}
        </View>
      </Animated.View>

      <Animated.View
        accessibilityElementsHidden={!flipped}
        importantForAccessibility={flipped ? 'auto' : 'no-hide-descendants'}
        style={[styles.card, styles.back, { backgroundColor: correct ? c.rightTint : c.wrongTint }, back, { pointerEvents: flipped ? 'auto' : 'none' }]}
      >
        <View>
          <Text style={[styles.verdict, { color: correct ? c.right : c.wrong }]}>{correct ? 'Correct!' : 'Not this time'}</Text>
          <Text style={styles.answer}>{LETTERS[daily.correct]}. {daily.options[daily.correct]}</Text>
          <Text style={styles.explain}>{daily.explanation}</Text>
        </View>
        <View style={{ gap: 12 }}>
          <Text style={styles.goal}>{goalText}</Text>
          <ChunkyButton label="Try it again" onPress={reset} color={c.ink} edge="#000000" textColor={c.white} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: c.white, borderRadius: 28, padding: 20, shadowColor: c.ink, shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  back: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  title: { fontFamily: f.heading, fontSize: 18, lineHeight: 24, color: c.ink, flexShrink: 1 },
  tag: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 3 },
  tagText: { fontFamily: f.bold, fontSize: 14, lineHeight: 20, color: c.ink },
  question: { fontFamily: f.medium, fontSize: 19, lineHeight: 28, color: c.ink, marginBottom: 16 },
  option: { minHeight: 56, borderRadius: 18, backgroundColor: c.mist, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 12, overflow: 'hidden' },
  letter: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontFamily: f.bold, fontSize: 16, lineHeight: 22, color: c.ink },
  optionText: { fontFamily: f.medium, fontSize: 18, lineHeight: 25, color: c.ink, flex: 1 },
  verdict: { fontFamily: f.display, fontSize: 42, lineHeight: 50 },
  answer: { fontFamily: f.bold, fontSize: 20, lineHeight: 28, color: c.ink, marginTop: 4, marginBottom: 8 },
  explain: { fontFamily: f.body, fontSize: 18, lineHeight: 27, color: c.ink },
  goal: { fontFamily: f.bold, fontSize: 16, lineHeight: 22, color: c.ink, textAlign: 'center' },
});
