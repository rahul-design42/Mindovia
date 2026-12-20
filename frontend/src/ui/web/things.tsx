import { View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { c } from '@/ui/theme';

import { move } from './motion';

const ink = { stroke: c.ink, strokeWidth: 3.2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const drawings = {
  plane: (
    <>
      <Path d="M5 30 L59 7 L44 55 L29 40 Z" fill={c.white} {...ink} />
      <Path d="M59 7 L29 40 L30 56 L37 48" fill={c.blue} {...ink} />
    </>
  ),
  star: <Path d="M32 6 L40 24 L59 26 L45 39 L49 58 L32 48 L15 58 L19 39 L5 26 L24 24 Z" fill={c.yellow} {...ink} />,
  pencil: (
    <>
      <Path d="M8 56 L13 39 L42 10 L54 22 L25 51 Z" fill={c.coral} {...ink} />
      <Path d="M8 56 L13 39 L25 51 Z" fill={c.white} {...ink} />
      <Line x1={35} y1={17} x2={47} y2={29} {...ink} />
    </>
  ),
  bulb: (
    <>
      <Path d="M32 5 A20 20 0 0 1 42 42 L42 47 L22 47 L22 42 A20 20 0 0 1 32 5 Z" fill={c.yellow} {...ink} />
      <Path d="M27 47 L27 32 L32 36 L37 32 L37 47" fill="none" {...ink} />
      <Rect x={24} y={47} width={16} height={11} rx={4} fill={c.white} {...ink} />
    </>
  ),
  sums: (
    <>
      <Rect x={13} y={5} width={38} height={54} rx={8} fill={c.green} {...ink} />
      <Rect x={20} y={12} width={24} height={11} rx={3} fill={c.white} {...ink} />
      {[33, 45].map((y) => [24, 40].map((x) => <Circle key={`${x}${y}`} cx={x} cy={y} r={3.4} fill={c.ink} />))}
    </>
  ),
  book: (
    <>
      <Path d="M32 18 Q18 8 5 14 L5 50 Q18 44 32 54 Z" fill={c.pink} {...ink} />
      <Path d="M32 18 Q46 8 59 14 L59 50 Q46 44 32 54 Z" fill={c.white} {...ink} />
      <Path d="M40 26 Q46 22 52 24 M40 35 Q46 31 52 33" fill="none" {...ink} />
    </>
  ),
};

/** A small drawing that moves a little by itself, somewhere in the empty room of a page. Decoration only. */
export function Thing({ name, size = 64, how = 'float', delay = 0, style }: { name: keyof typeof drawings; size?: number; how?: 'float' | 'sway' | 'plane'; delay?: number; style?: ViewStyle }) {
  return (
    <View aria-hidden style={[{ position: 'absolute', width: size, height: size, pointerEvents: 'none' }, style]}>
      {/* Started in the past, so that they do not all move together. */}
      <View {...move(how, -delay)}>
        <Svg viewBox="0 0 64 64" width={size} height={size}>
          {drawings[name]}
        </Svg>
      </View>
    </View>
  );
}

/** The room that is left above or below a form. The drawings in it show only when it is high enough for them. */
const Left = ({ children }: { children: React.ReactNode }) => (
  <View aria-hidden style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, pointerEvents: 'none' }} {...({ dataSet: { left: 'yes' } } as object)}>
    <View style={{ flex: 1 }}>{children}</View>
  </View>
);
export const Above = () => (
  <Left>
    <Thing name="star" size={46} how="sway" style={{ top: 34, right: 40 }} />
  </Left>
);
export const Below = () => (
  <Left>
    <Thing name="book" size={58} delay={1400} style={{ bottom: 30, left: 40 }} />
    <Thing name="pencil" size={50} how="sway" delay={2000} style={{ bottom: 34, right: 44 }} />
  </Left>
);
/** The same for the side with the two people: not in low windows. */
export const Roomy = ({ children }: { children: React.ReactNode }) => (
  <View aria-hidden style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' }} {...({ dataSet: { roomy: 'yes' } } as object)}>
    {children}
  </View>
);

const step = { width: '100%', viewBox: '0 0 120 120', style: { aspectRatio: 1, maxWidth: 132 } } as const;

/** A paper goes up. */
export const UploadArt = () => (
  <Svg {...step} aria-hidden>
    <Path d="M18 72 L18 100 Q18 108 26 108 L94 108 Q102 108 102 100 L102 72" fill={c.blue} {...ink} />
    <G {...move('sheet')}>
      <Path d="M38 12 L70 12 L84 26 L84 84 L38 84 Z" fill={c.white} {...ink} />
      <Path d="M70 12 L70 26 L84 26" fill={c.yellow} {...ink} />
      <Path d="M61 72 L61 42 M50 53 L61 41 L72 53" fill="none" {...ink} />
    </G>
    <Path d="M18 88 L102 88 L102 100 Q102 108 94 108 L26 108 Q18 108 18 100 Z" fill={c.blue} {...ink} />
  </Svg>
);
/** Questions are ticked one after another. */
export const CheckArt = () => (
  <Svg {...step} aria-hidden>
    <Rect x={18} y={12} width={84} height={96} rx={12} fill={c.white} {...ink} />
    {[34, 60, 86].map((y, i) => (
      <G key={y}>
        <Rect x={29} y={y - 9} width={18} height={18} rx={5} fill={c.white} {...ink} />
        <Line x1={58} y1={y} x2={i === 1 ? 80 : 90} y2={y} {...ink} />
        <G {...move('tick', i * 450)}>
          <Rect x={29} y={y - 9} width={18} height={18} rx={5} fill={c.green} {...ink} />
          <Path d={`M33 ${y} L37 ${y + 4} L43 ${y - 4}`} fill="none" {...ink} />
        </G>
      </G>
    ))}
  </Svg>
);
/** The clock runs. */
export const ClockArt = () => (
  <Svg {...step} aria-hidden>
    <Rect x={52} y={8} width={16} height={14} rx={4} fill={c.ink} />
    <Circle cx={60} cy={64} r={43} fill={c.coral} {...ink} />
    <Circle cx={60} cy={64} r={32} fill={c.white} {...ink} />
    <Path d="M60 38 L60 42 M60 86 L60 90 M34 64 L38 64 M82 64 L86 64" fill="none" {...ink} />
    <G {...move('hand')}>
      <Line x1={60} y1={64} x2={60} y2={46} {...ink} strokeWidth={4.5} />
    </G>
    <Line x1={60} y1={64} x2={71} y2={69} {...ink} strokeWidth={4.5} />
    <Circle cx={60} cy={64} r={4} fill={c.ink} />
  </Svg>
);

const BOOKS: [number, number, string][] = [
  [26, 92, c.blue], [20, 78, c.yellow], [30, 100, c.pink], [18, 84, c.white], [24, 70, c.green], [22, 96, c.coral], [28, 82, c.purple], [18, 90, c.yellow], [26, 74, c.blue],
];
/** Where each book starts, and where the last one ends. */
const STARTS = BOOKS.reduce((all, [w]) => [...all, all[all.length - 1] + w], [4]);
/** Books on the line above the foot of the page. */
export function Shelf() {
  const x = STARTS[BOOKS.length];
  return (
    <Svg viewBox="0 0 330 112" width={330} height={112} aria-hidden>
      {BOOKS.map(([w, h, color], i) => {
        const at = STARTS[i];
        return (
          <G key={i}>
            <Rect x={at} y={110 - h} width={w} height={h} rx={4} fill={color} {...ink} />
            <Path d={`M${at} ${124 - h} L${at + w} ${124 - h} M${at} ${96} L${at + w} ${96}`} {...ink} />
          </G>
        );
      })}
      <G transform={`rotate(14 ${x + 14} 108)`}>
        <Rect x={x + 12} y={22} width={24} height={86} rx={4} fill={c.green} {...ink} />
        <Path d={`M${x + 12} 38 L${x + 36} 38`} {...ink} />
      </G>
      <Circle cx={x + 76} cy={89} r={20} fill={c.coral} {...ink} />
      <Path d={`M${x + 76} 72 Q${x + 78} 62 ${x + 86} 60`} fill="none" {...ink} />
    </Svg>
  );
}
