import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation, interpolate, interpolateColor, SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue,
} from 'react-native-reanimated';
import { tap } from './haptics';
import { deckOrder, SubjectKey, subjects } from './sampleData';
import { SubjectArt } from './SubjectArt';
import { c, f, GUTTER } from './tokens';

const GAP = 14;

function Card({ id, index, x, width, onOpen }: { id: SubjectKey; index: number; x: SharedValue<number>; width: number; onOpen: (name: string) => void }) {
  const s = subjects[id];
  const step = width + GAP;
  const card = useAnimatedStyle(() => {
    const d = (x.value - index * step) / step;
    return {
      transform: [
        { scale: interpolate(Math.abs(d), [0, 1], [1, 0.92], Extrapolation.CLAMP) },
        { rotate: `${interpolate(d, [-1, 0, 1], [2.5, 0, -2.5], Extrapolation.CLAMP)}deg` },
      ],
    };
  });
  const art = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(x.value, [(index - 1) * step, index * step, (index + 1) * step], [50, 0, -50], Extrapolation.CLAMP) }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${s.name}. ${s.done} of ${s.total} questions done. Next topic, ${s.next}`}
      onPress={() => { tap(); onOpen(s.name); }}
    >
      <Animated.View style={[styles.card, { width, backgroundColor: s.color }, card]}>
        <View style={styles.copy}>
          <Text style={[styles.name, { color: s.text }]} numberOfLines={1} adjustsFontSizeToFit>{s.name}</Text>
          <Text style={[styles.count, { color: s.text }]}>{s.done} of {s.total} questions done</Text>
          <Text style={[styles.next, { color: s.text }]} numberOfLines={2}>Next: {s.next}</Text>
        </View>
        <Animated.View style={[styles.art, art]}><SubjectArt subject={id} width={width - 24} /></Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export function SubjectDeck({ screenWidth, onOpen }: { screenWidth: number; onOpen: (name: string) => void }) {
  const width = Math.round(screenWidth * 0.76);
  const step = width + GAP;
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  const stops = deckOrder.map((_, i) => i * step);
  const tints = deckOrder.map((k) => subjects[k].tint);
  const bg = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(x.value, stops, tints) }));

  return (
    <Animated.View style={[styles.section, bg]}>
      <Text style={styles.title}>Pick a subject</Text>
      <Animated.ScrollView
        horizontal
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        contentContainerStyle={{ paddingLeft: GUTTER, paddingRight: screenWidth - width - GUTTER, gap: GAP, paddingVertical: 8 }}
      >
        {deckOrder.map((id, i) => <Card key={id} id={id} index={i} x={x} width={width} onOpen={onOpen} />)}
      </Animated.ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: 28, paddingBottom: 28 },
  title: { fontFamily: f.display, fontSize: 32, lineHeight: 38, color: c.ink, marginHorizontal: GUTTER, marginBottom: 8 },
  card: { borderRadius: 32, overflow: 'hidden', height: 372, justifyContent: 'space-between' },
  copy: { padding: 22, paddingBottom: 0 },
  name: { fontFamily: f.display, fontSize: 46, lineHeight: 54 },
  count: { fontFamily: f.bold, fontSize: 17, lineHeight: 24 },
  next: { fontFamily: f.medium, fontSize: 17, lineHeight: 24 },
  art: { alignItems: 'center' },
});
