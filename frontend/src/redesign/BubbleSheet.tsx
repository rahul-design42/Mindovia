import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { tick } from './haptics';
import { SubjectKey, subjects } from './sampleData';
import { c, f } from './tokens';

const COLUMNS = 8;
const GAP = 7;

interface BubbleProps {
  index: number;
  size: number;
  subject?: SubjectKey;
  isNext: boolean;
  selected: boolean;
  onPress: (index: number) => void;
}

function Bubble({ index, size, subject, isNext, selected, onPress }: BubbleProps) {
  const fill = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    // The first fills arrive as a wave; a bubble filled later reacts straight away.
    fill.set(subject ? withDelay(index < 26 ? 250 + index * 22 : 0, withSpring(1, { damping: 11, stiffness: 190 })) : 0);
  }, [subject, index, fill]);

  useEffect(() => {
    if (isNext) {
      pulse.set(withRepeat(withSequence(withTiming(1.14, { duration: 650 }), withTiming(1, { duration: 650 })), -1));
    } else {
      cancelAnimation(pulse);
      pulse.set(withTiming(1));
    }
  }, [isNext, pulse]);

  const ink = useAnimatedStyle(() => ({ transform: [{ scale: fill.value }] }));
  const outer = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  // Cobalt ink would vanish on the cobalt hero, so Polity fills white here.
  const inkColor = subject === 'polity' ? c.white : subject ? subjects[subject].color : c.white;

  const label = subject
    ? `Question ${index + 1}, answered, ${subjects[subject].name}`
    : isNext ? `Question ${index + 1}, next. Go to question of the day` : `Question ${index + 1}, not answered`;

  return (
    <Pressable onPress={() => { tick(); onPress(index); }} accessibilityRole="button" accessibilityLabel={label} hitSlop={GAP / 2}>
      <Animated.View
        style={[
          styles.bubble,
          { width: size, height: size, borderRadius: size / 2 },
          isNext && styles.next,
          selected && styles.selected,
          outer,
        ]}
      >
        <Text style={[styles.number, isNext && { color: c.ink }]} maxFontSizeMultiplier={1.1}>{index + 1}</Text>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: inkColor }, ink]} />
      </Animated.View>
    </Pressable>
  );
}

interface Props {
  width: number;
  total: number;
  answered: SubjectKey[];
  selected: number | null;
  onPress: (index: number) => void;
}

export function BubbleSheet({ width, total, answered, selected, onPress }: Props) {
  const size = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);
  return (
    <View style={[styles.sheet, { width }]}>
      {Array.from({ length: total }, (_, i) => (
        <Bubble
          key={i}
          index={i}
          size={size}
          subject={answered[i]}
          isNext={i === answered.length}
          selected={selected === i}
          onPress={onPress}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  bubble: { borderWidth: 2, borderColor: '#8C96FF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  next: { backgroundColor: c.marigold, borderColor: c.marigold },
  selected: { borderColor: c.ink, borderWidth: 3 },
  number: { fontFamily: f.bold, fontSize: 13, lineHeight: 18, color: c.onCobalt },
});
