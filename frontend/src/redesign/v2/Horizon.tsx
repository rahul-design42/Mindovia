import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, Extrapolation, interpolate, SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { tick } from '../haptics';
import { DAYS_AHEAD, exams, history } from './sampleData';
import { c, f, PAD, skies, SKY_ORDER, SkyName } from './tokens';

const CURVE = 218;
const TOP = 42;
const BAND = 104;
const TODAY = history.length - 1;
const COUNT = history.length + DAYS_AHEAD;
const STEPS = 8;

/** Samples a smooth line through the points, so the marker and the drawn line always agree. */
function sample(xs: number[], ys: number[]) {
  const sx: number[] = [];
  const sy: number[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const p0 = ys[Math.max(0, i - 1)], p1 = ys[i], p2 = ys[i + 1], p3 = ys[Math.min(ys.length - 1, i + 2)];
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      sx.push(xs[i] + (xs[i + 1] - xs[i]) * t);
      sy.push(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
    }
  }
  sx.push(xs[xs.length - 1]);
  sy.push(ys[ys.length - 1]);
  return { sx, sy };
}

const toPath = (xs: number[], ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join('');

function dayLabel(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

function Sky({ name, on }: { name: SkyName; on: boolean }) {
  const o = useSharedValue(on ? 1 : 0);
  useEffect(() => { o.set(withTiming(on ? 1 : 0, { duration: 700 })); }, [on, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <LinearGradient colors={[...skies[name], c.surface]} locations={[0, 0.52, 0.86, 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function describe(i: number) {
  const offset = i - TODAY;
  if (offset <= 0) {
    const d = history[i];
    const diff = i > 0 ? d.acc - history[i - 1].acc : 0;
    const trend = diff === 0 ? 'no change' : `${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'point' : 'points'}`;
    return { when: offset === 0 ? 'Today' : dayLabel(offset), big: String(d.acc), unit: '%', line: `${d.n} questions, ${trend}` };
  }
  const exam = exams.find((e) => e.inDays === offset);
  return {
    when: dayLabel(offset),
    big: String(offset),
    unit: offset === 1 ? 'day away' : 'days away',
    line: exam ? `${exam.title}, ${exam.time}` : 'Nothing scheduled yet',
  };
}

interface Props { width: number; insetTop: number; sky: SkyName; scrollY: SharedValue<number>; header: React.ReactNode }

export function Horizon({ width, insetTop, sky, scrollY, header }: Props) {
  const [index, setIndex] = useState(TODAY);

  const g = useMemo(() => {
    const x0 = PAD;
    const gap = (width - PAD * 2) / (COUNT - 1);
    const values = history.map((h) => h.acc);
    const lo = Math.min(...values), hi = Math.max(...values);
    const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * BAND;
    const xs = Array.from({ length: COUNT }, (_, i) => x0 + i * gap);
    // After today the line is flat and dashed on purpose: it is not a prediction.
    const ys = xs.map((_, i) => y(values[Math.min(i, TODAY)]));
    const past = sample(xs.slice(0, TODAY + 1), ys.slice(0, TODAY + 1));
    // Carry the opening slope to the screen edge so the line doesn't start with a flat stub.
    const edgeY = ys[0] + ((ys[0] - ys[1]) * x0) / gap;
    const line = toPath([0, ...past.sx], [edgeY, ...past.sy]);
    const todayX = xs[TODAY], todayY = ys[TODAY];
    return {
      x0, gap, xs, todayX, todayY,
      sx: [...past.sx, width], sy: [...past.sy, todayY],
      line,
      ahead: `M${todayX} ${todayY}H${width}`,
      fill: `${line}H${width}V${CURVE}H0Z`,
    };
  }, [width]);

  // On opening, the sun travels from two weeks ago to today, which also shows it can be moved.
  const pos = useSharedValue(g.x0);
  const dragging = useSharedValue(false);
  useEffect(() => {
    pos.set(withDelay(450, withTiming(g.todayX, { duration: 1500, easing: Easing.inOut(Easing.cubic) })));
  }, [g.todayX, pos]);

  const { x0, gap, sx, sy, todayX } = g;
  useAnimatedReaction(
    () => Math.max(0, Math.min(COUNT - 1, Math.round((pos.value - x0) / gap))),
    (now, before) => {
      if (before !== null && now !== before) {
        scheduleOnRN(setIndex, now);
        if (dragging.value) scheduleOnRN(tick);
      }
    },
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onStart(() => { dragging.set(true); })
    .onUpdate((e) => { pos.set(Math.max(x0, Math.min(width - x0, e.x))); })
    .onFinalize((_, moved) => { dragging.set(false); if (moved) pos.set(withSpring(todayX, { damping: 20, stiffness: 130 })); });

  const marker = useAnimatedStyle(() => ({
    transform: [{ translateX: pos.value - 40 }, { translateY: interpolate(pos.value, sx, sy, Extrapolation.CLAMP) - 40 }],
  }));
  const hair = useAnimatedStyle(() => ({
    opacity: withTiming(Math.abs(pos.value - todayX) > 3 ? 0.55 : 0, { duration: 120 }),
    transform: [{ translateX: pos.value }],
  }));

  const read = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [20, 190], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: Math.max(0, scrollY.value) * 0.35 }],
  }));

  const d = describe(index);

  return (
    <View style={{ paddingTop: insetTop, overflow: 'hidden' }}>
      {SKY_ORDER.map((n) => <Sky key={n} name={n} on={n === sky} />)}
      {header}
      <Animated.View style={[styles.read, read]} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${d.when}. ${d.big} ${d.unit}. ${d.line}`}>
        <Text style={styles.when}>{index === TODAY ? 'Accuracy today' : d.when}</Text>
        <View style={styles.figure}>
          <Text style={styles.big} maxFontSizeMultiplier={1.15}>{d.big}</Text>
          <Text style={styles.unit} maxFontSizeMultiplier={1.15}>{d.unit}</Text>
        </View>
        <Text style={styles.line} numberOfLines={1}>{d.line}</Text>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <View
          style={{ height: CURVE }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Accuracy timeline"
          accessibilityValue={{ text: `${d.when}, ${d.big} ${d.unit}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const next = Math.max(0, Math.min(COUNT - 1, index + (e.nativeEvent.actionName === 'increment' ? 1 : -1)));
            pos.set(g.xs[next]);
          }}
        >
          <Svg width={width} height={CURVE} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGradient id="land" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.3} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
              </SvgGradient>
            </Defs>
            <Path d={g.fill} fill="url(#land)" />
            <Path d={g.line} stroke={c.white} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={g.ahead} stroke={c.white} strokeOpacity={0.75} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" fill="none" />
            {exams.map((e) => (
              <Circle key={e.inDays} cx={g.xs[TODAY + e.inDays]} cy={g.todayY} r={5.5} fill={c.ink} stroke={c.white} strokeWidth={2.5} />
            ))}
            {exams.map((e) => {
              const date = new Date();
              date.setDate(date.getDate() + e.inDays);
              return (
                <SvgText key={e.title} x={g.xs[TODAY + e.inDays]} y={g.todayY - 15} fill={c.white} fontFamily={f.semi} fontSize={14} textAnchor="middle">
                  {date.getDate()}
                </SvgText>
              );
            })}
          </Svg>
          <Animated.View pointerEvents="none" style={[styles.hair, hair]} />
          <Animated.View pointerEvents="none" style={[styles.marker, marker]}>
            <Svg width={80} height={80}>
              <Defs>
                <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={c.sun} stopOpacity={0.75} />
                  <Stop offset="1" stopColor={c.sun} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={40} cy={40} r={40} fill="url(#glow)" />
              <Circle cx={40} cy={40} r={10} fill={c.sun} stroke={c.white} strokeWidth={3} />
            </Svg>
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  read: { paddingHorizontal: PAD + 4, paddingTop: 22 },
  when: { fontFamily: f.medium, fontSize: 16, lineHeight: 22, color: c.white },
  big: { fontFamily: f.medium, fontSize: 92, lineHeight: 100, letterSpacing: -4.5, color: c.white, fontVariant: ['tabular-nums'] },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: 8, height: 100 },
  unit: { fontFamily: f.medium, fontSize: 32, lineHeight: 40, letterSpacing: -0.8, color: c.white },
  line: { fontFamily: f.medium, fontSize: 16, lineHeight: 23, color: c.white },
  marker: { position: 'absolute', left: 0, top: 0, width: 80, height: 80 },
  hair: { position: 'absolute', left: -0.5, top: 0, bottom: 0, width: 1, backgroundColor: c.white },
});
