import { useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { CORNER, LATE, LINE, seen, SKETCH, STEPS, stretch, TURN } from './sketch';
import { c } from './theme';
import { web } from './wide';

const round = { fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const DARK = '#FFB300';
const WOOD = '#FFE3B8';

/** One pencil, bent into an M, in the parts that can move. On a sheet of 100 by 100; the files in assets/images are drawn from the same shapes. */
const Still = () => (
  <>
    <Path d="M17 72 V24" {...round} stroke={c.ink} strokeWidth={25} />
    <Path d="M17 66 V24 Q17 10 27 21 L50 46 L73 21 Q83 10 83 24" {...round} stroke={c.ink} strokeWidth={25} />
    <Path d="M25 18.8 L50 46 L75 18.8" fill="none" strokeLinejoin="round" stroke={DARK} strokeWidth={17} />
    <Path d="M17 66 V24 Q17 10 27 21 M83 24.5 V24 Q83 10 73 21" fill="none" stroke={c.yellow} strokeWidth={17} />
    <Path d="M17 72 V66" {...round} stroke={c.pink} strokeWidth={17} />
    <Rect x={6.7} y={56} width={20.6} height={10} fill={c.white} stroke={c.ink} strokeWidth={4} />
  </>
);
const Shaft = () => (
  <>
    {/* The inner edge begins lower: above it the leg goes over into the bend. */}
    <Path d="M74.6 32 L70.5 36 V52 H74.6 Z M91.4 24 H95.5 V52 H91.4 Z" fill={c.ink} />
    <Path d="M83 24 V52.5" stroke={c.yellow} strokeWidth={17} />
  </>
);
/** Over the top of the leg, so that it is round however the leg stands. */
const Corner = () => <Circle cx={CORNER[0]} cy={CORNER[1]} r={8.5} fill={c.yellow} />;
const Tip = () => (
  <>
    <Path d="M70.8 50 H95.2 L83 86 Z" fill={WOOD} stroke={c.ink} strokeWidth={4.4} strokeLinejoin="round" />
    <Path d="M79.6 76 H86.4 L83 86 Z" fill={c.ink} stroke={c.ink} strokeWidth={3} strokeLinejoin="round" />
    <Path d="M74.5 47 H91.5 V51 Q87.5 57 83 51 Q78.5 57 74.5 51 Z" fill={c.yellow} />
    <Path d="M74 51 Q78.5 57 83 51 Q87.5 57 92 51" {...round} stroke={c.ink} strokeWidth={4} />
  </>
);

/** The logo. */
export function Logo({ size = 48 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 100 100" width={size} height={size} accessibilityRole="image" accessibilityLabel="Mindoviaa">
      <Still />
      <Shaft />
      <Corner />
      <Tip />
      <Path d={LINE} {...round} stroke={c.link} strokeWidth={6} />
    </Svg>
  );
}

/** Of the line, on the sheet of 100. Browsers are told to count it as 1 instead. */
const LENGTH = 76.5;

const MovingPath = Animated.createAnimatedComponent(Path);
const at = STEPS.map((s) => s.at);
type Steps = ReturnType<Animated.Value['interpolate']>;

/** While something loads: the pencil draws the line of the logo, again and again. */
export function Sketching({ size = 72, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const [time] = useState(() => new Animated.Value(0));
  const [here] = useState(() => new Animated.Value(web ? 1 : 0));
  useEffect(() => {
    if (web) return;
    const come = Animated.timing(here, { toValue: 1, duration: 200, delay: LATE, useNativeDriver: true });
    come.start();
    return () => come.stop();
  }, [here]);
  const runs = !web && !still;
  useEffect(() => {
    if (!runs) return;
    const turn = Animated.loop(Animated.timing(time, { toValue: 1, duration: TURN, easing: Easing.linear, useNativeDriver: false }));
    turn.start();
    return () => turn.stop();
  }, [runs, time]);

  const value = (of: (s: (typeof STEPS)[number]) => number) => time.interpolate({ inputRange: at, outputRange: STEPS.map(of) });
  const rotate = { rotate: time.interpolate({ inputRange: at, outputRange: STEPS.map((s) => `${s.turn}deg`) }) };
  const leg = (last: { scaleY: Steps } | { translateY: Steps }) => (runs ? { transformOrigin: `${CORNER[0]}% ${CORNER[1]}%`, transform: [rotate, last] } : null);
  const line = runs ? { strokeDashoffset: value((s) => s.line * LENGTH), opacity: value((s) => seen(s.line)), strokeDasharray: [LENGTH, 2 * LENGTH] } : null;
  const part = (name: 'all' | 'shaft' | 'tip' | 'line') => (web ? ({ dataSet: { sketch: name }, ...(name === 'line' ? { pathLength: 1 } : null) } as object) : null);
  const sheet = { viewBox: '0 0 100 100', width: size, height: size } as const;
  const over = { position: 'absolute', top: 0, left: 0, width: size, height: size } as const;

  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={[{ width: size, height: size, alignSelf: 'center', opacity: web ? undefined : here }, style]} {...part('all')}>
      {/* Its movement comes with it, so that the two always belong together. */}
      {web ? <style dangerouslySetInnerHTML={{ __html: SKETCH }} /> : null}
      <Svg {...sheet} style={over}>
        <Still />
      </Svg>
      <Animated.View style={[over, leg({ scaleY: value((s) => stretch(s.more)) })]} {...part('shaft')}>
        <Svg {...sheet}>
          <Shaft />
        </Svg>
      </Animated.View>
      <Svg {...sheet} style={over}>
        <Corner />
      </Svg>
      <Animated.View style={[over, leg({ translateY: value((s) => (s.more * size) / 100) })]} {...part('tip')}>
        <Svg {...sheet}>
          <Tip />
        </Svg>
      </Animated.View>
      <Svg {...sheet} style={over}>
        {line ? <MovingPath d={LINE} {...round} stroke={c.link} strokeWidth={6} {...line} /> : <Path d={LINE} {...round} stroke={c.link} strokeWidth={6} {...part('line')} />}
      </Svg>
    </Animated.View>
  );
}
