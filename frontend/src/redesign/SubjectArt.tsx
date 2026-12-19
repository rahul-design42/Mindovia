import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { SubjectKey } from './sampleData';
import { c } from './tokens';

/** One family of flat, geometric illustrations. All share a 280 x 190 canvas and sit on its baseline. */
export function SubjectArt({ subject, width }: { subject: SubjectKey; width: number }) {
  return (
    <Svg width={width} height={(width * 190) / 280} viewBox="0 0 280 190">
      {ART[subject]}
    </Svg>
  );
}

const ART: Record<SubjectKey, React.ReactNode> = {
  // Stupa
  history: (
    <G>
      <Circle cx={222} cy={48} r={30} fill={c.coral} />
      <Rect x={136} y={14} width={8} height={40} fill={c.ink} />
      <Rect x={118} y={20} width={44} height={7} rx={3} fill={c.ink} />
      <Rect x={124} y={33} width={32} height={7} rx={3} fill={c.ink} />
      <Rect x={116} y={50} width={48} height={20} fill={c.white} />
      <Path d="M52 150a88 88 0 0 1 176 0z" fill={c.white} />
      <Path d="M140 62a88 88 0 0 1 88 88h-88z" fill="#FFE39A" />
      <Rect x={34} y={146} width={212} height={18} fill={c.ink} />
      <Rect x={16} y={164} width={248} height={26} fill={c.coral} />
      {[34, 66, 98, 158, 190, 222].map((x) => <Rect key={x} x={x} y={170} width={14} height={20} fill={c.ink} />)}
      <Path d="M124 190v-18a16 16 0 0 1 32 0v18z" fill={c.ink} />
    </G>
  ),
  // Mountains and a river
  geography: (
    <G>
      <Circle cx={62} cy={50} r={30} fill={c.marigold} />
      <Path d="M70 190 168 26l98 164z" fill={c.ink} />
      <Path d="M168 26l33 55-18 12-15-13-17 14-16-12z" fill={c.white} />
      <Path d="M0 190 72 92l74 98z" fill="#0B7C49" />
      <Path d="M72 92l22 30-13 8-10-9-12 9-10-8z" fill={c.white} />
      <Path d="M150 190c-6-22 42-24 30-44 30 18-4 26 48 44z" fill={c.aqua} />
    </G>
  ),
  // Round parliament-style hall
  polity: (
    <G>
      <Circle cx={140} cy={74} r={62} fill={c.marigold} />
      <Path d="M92 66a48 34 0 0 1 96 0z" fill={c.white} />
      <Rect x={136} y={10} width={8} height={26} fill={c.white} />
      <Path d="M144 10h28l-8 8 8 8h-28z" fill={c.coral} />
      <Rect x={14} y={64} width={252} height={22} rx={6} fill={c.white} />
      <Rect x={24} y={86} width={232} height={74} fill={c.ink} />
      {[30, 62, 94, 126, 158, 190, 222].map((x) => <Rect key={x} x={x} y={86} width={22} height={74} fill={c.onCobalt} />)}
      <Rect x={14} y={158} width={252} height={14} fill={c.white} />
      <Rect x={0} y={172} width={280} height={18} fill={c.marigold} />
    </G>
  ),
  // Coins that climb
  economy: (
    <G>
      {[{ x: 48, n: 2 }, { x: 112, n: 4 }, { x: 176, n: 5 }, { x: 240, n: 7 }].map(({ x, n }, s) => (
        <G key={x}>
          {Array.from({ length: n }, (_, i) => (
            <G key={i}>
              <Path d={`M${x - 29} ${172 - i * 20}v10a29 9 0 0 0 58 0v-10z`} fill={c.ink} />
              <Ellipse cx={x} cy={172 - i * 20} rx={29} ry={9} fill={s % 2 ? c.white : c.marigold} />
            </G>
          ))}
        </G>
      ))}
    </G>
  ),
  // Leaves over water
  environment: (
    <G>
      <Circle cx={212} cy={52} r={34} fill={c.marigold} />
      <Path d="M136 172C60 160 34 96 56 22c66 20 98 78 80 150z" fill={c.ink} />
      <Path d="M62 34c18 54 40 94 72 134" stroke={c.leaf} strokeWidth={5} fill="none" />
      <Path d="M140 172c-8-58 30-96 100-92 4 62-36 98-100 92z" fill={c.leaf} />
      <Path d="M232 88c-40 18-68 44-90 80" stroke={c.ink} strokeWidth={5} fill="none" />
      <Path d="M0 166q23-16 47 0t47 0 46 0 47 0 47 0 46 0v24H0z" fill={c.white} />
    </G>
  ),
  // Planet, ring and satellite
  science: (
    <G>
      <Circle cx={132} cy={104} r={66} fill={c.ink} />
      <Path d="M132 38a66 66 0 0 1 0 132z" fill="#2A2D6B" />
      <Circle cx={108} cy={82} r={12} fill={c.orchid} />
      <Circle cx={150} cy={130} r={8} fill={c.aqua} />
      <Ellipse cx={132} cy={104} rx={122} ry={30} stroke={c.marigold} strokeWidth={9} fill="none" transform="rotate(-18 132 104)" />
      <Path d="M76 70a66 66 0 0 1 112 0l-112 36z" fill={c.ink} />
      <G transform="rotate(20 236 40)">
        <Rect x={222} y={28} width={28} height={24} rx={4} fill={c.white} />
        <Rect x={194} y={32} width={24} height={16} fill={c.aqua} />
        <Rect x={254} y={32} width={24} height={16} fill={c.aqua} />
      </G>
    </G>
  ),
};
