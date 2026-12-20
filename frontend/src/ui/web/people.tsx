import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { c } from '@/ui/theme';

import { eyes, move } from './motion';

const ink = { stroke: c.ink, strokeWidth: 3.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** A sleeve: the same line drawn twice, so that it gets an edge. */
const Sleeve = ({ d, color }: { d: string; color: string }) => (
  <>
    <Path d={d} fill="none" stroke={c.ink} strokeWidth={29} strokeLinejoin="round" strokeLinecap="round" />
    <Path d={d} fill="none" stroke={color} strokeWidth={22} strokeLinejoin="round" strokeLinecap="round" />
  </>
);

/** Drawn on the board again and again. The length 1 lets one rule draw any line. */
const line = (delay: number) => ({ pathLength: 1, ...move('draw', delay) }) as object;

/** A teacher at the board and a student at a desk, in the colours of the app. */
export function People() {
  return (
    <Svg viewBox="0 0 530 424" width="100%" style={{ aspectRatio: 530 / 424 }} accessibilityRole="image" accessibilityLabel="A teacher at the board and a student at a desk">
      {/* The board */}
      <Rect x={174} y={22} width={342} height={226} rx={22} fill={c.ink} />
      <Rect x={166} y={14} width={342} height={226} rx={22} fill={c.white} {...ink} />
      <Path d="M284 142 L284 62 L376 142 Z" fill={c.blue} {...move('fill')} />
      <Path d="M284 142 L284 62 L376 142 Z" fill="none" {...ink} {...line(0)} />
      <Path d="M284 126 L300 126 L300 142" fill="none" {...ink} {...line(500)} />
      <G {...move('fill', 900)}>
        <Circle cx={438} cy={80} r={29} fill={c.green} {...ink} />
        <Path d="M438 80 L438 51 A29 29 0 0 1 463 95 Z" fill={c.pink} {...ink} />
      </G>
      <Path d="M284 176 L338 176" fill="none" {...ink} {...line(1300)} />
      <Path d="M284 196 L320 196" fill="none" {...ink} {...line(1700)} />

      <Line x1={14} y1={412} x2={520} y2={412} {...ink} />

      {/* The teacher */}
      <G>
        <Path d="M88 322 L92 402 L112 402 L117 322 Z" fill={c.link} {...ink} />
        <Path d="M123 322 L128 402 L148 402 L152 322 Z" fill={c.link} {...ink} />
        <Path d="M80 411 Q82 396 98 396 L113 396 L113 411 Z" fill={c.ink} {...ink} />
        <Path d="M127 411 L127 396 L143 396 Q159 397 161 411 Z" fill={c.ink} {...ink} />
        <Path d="M109 130 L109 168 L131 168 L131 130 Z" fill="#D99A6C" {...ink} />
        <Path d="M108 156 Q84 160 78 180 L68 332 Q120 346 172 332 L162 180 Q156 160 132 156 Q120 172 108 156 Z" fill={c.coral} {...ink} />
        <Path d="M120 165 L120 214" fill="none" {...ink} />
        <Circle cx={120} cy={184} r={2.6} fill={c.ink} />
        <G {...move('teacher')}>
          <Circle cx={118} cy={56} r={18} fill={c.ink} />
          <Circle cx={88} cy={110} r={7} fill="#E8AE82" {...ink} />
          <Circle cx={152} cy={110} r={7} fill="#E8AE82" {...ink} />
          <Path d="M88 100 Q88 72 120 72 Q152 72 152 100 L152 114 Q150 146 120 146 Q90 146 88 114 Z" fill="#E8AE82" {...ink} />
          <Path d="M86 106 Q78 60 120 60 Q162 60 154 106 Q146 98 141 86 Q118 96 98 88 Q94 100 86 106 Z" fill={c.ink} {...ink} />
          <Circle cx={107} cy={112} r={10} fill={c.white} {...ink} strokeWidth={3} />
          <Circle cx={135} cy={112} r={10} fill={c.white} {...ink} strokeWidth={3} />
          <Line x1={117} y1={111} x2={125} y2={111} {...ink} strokeWidth={3} />
          <G {...eyes('open')}>
            <G {...move('blink')}>
              <Circle cx={109} cy={112} r={3} fill={c.ink} />
              <Circle cx={137} cy={112} r={3} fill={c.ink} />
            </G>
          </G>
          <Path d="M102 111 Q107 116 112 111 M130 111 Q135 116 140 111" fill="none" {...ink} strokeWidth={3} {...eyes('shut')} />
          <Path d="M111 130 Q121 139 132 129" fill="none" {...ink} strokeWidth={3} />
        </G>
        {/* Pointing at the board */}
        <G {...move('arm')}>
          <Line x1={222} y1={150} x2={270} y2={110} {...ink} strokeWidth={5} />
          <Circle cx={222} cy={150} r={11} fill="#E8AE82" {...ink} />
          <Sleeve d="M154 184 Q178 206 190 190 L210 163" color={c.coral} />
        </G>
        {/* A book under the other arm */}
        <G transform="rotate(-8 98 254)">
          <Rect x={76} y={224} width={50} height={62} rx={6} fill={c.yellow} {...ink} />
          <Line x1={86} y1={224} x2={86} y2={286} {...ink} />
        </G>
        <Sleeve d="M86 186 Q60 224 66 252 L88 266" color={c.coral} />
        <Circle cx={101} cy={268} r={10} fill="#E8AE82" {...ink} />
      </G>

      {/* The student */}
      <G>
        <Path d="M364 366 L362 402 L384 402 L388 366 Z" fill={c.blue} {...ink} />
        <Path d="M400 366 L404 402 L426 402 L424 366 Z" fill={c.blue} {...ink} />
        <Path d="M350 411 Q352 396 368 396 L386 396 L386 411 Z" fill={c.white} {...ink} />
        <Path d="M402 411 L402 396 L420 396 Q436 397 438 411 Z" fill={c.white} {...ink} />
        <Path d="M383 232 L383 262 L405 262 L405 232 Z" fill="#A86B43" {...ink} />
        <Path d="M382 252 Q350 254 344 284 L340 336 L448 336 L444 284 Q438 254 406 252 Q394 266 382 252 Z" fill={c.yellow} {...ink} />
        <G {...move('student')}>
          <Circle cx={362} cy={208} r={7} fill="#BC7D52" {...ink} />
          <Circle cx={426} cy={208} r={7} fill="#BC7D52" {...ink} />
          <Path d="M362 198 Q362 170 394 170 Q426 170 426 198 L426 212 Q424 244 394 244 Q364 244 362 212 Z" fill="#BC7D52" {...ink} />
          <Path d="M360 202 Q350 168 374 160 Q384 146 402 154 Q424 148 428 168 Q438 180 428 202 Q422 194 420 184 Q408 190 398 182 Q384 192 370 184 Q368 196 360 202 Z" fill={c.ink} {...ink} />
          <G {...eyes('open')}>
            <G {...move('blink', 1700)}>
              <Circle cx={383} cy={210} r={3.4} fill={c.ink} />
              <Circle cx={405} cy={210} r={3.4} fill={c.ink} />
            </G>
          </G>
          <Path d="M378 209 Q383 214 388 209 M400 209 Q405 214 410 209" fill="none" {...ink} strokeWidth={3} {...eyes('shut')} />
          <Path d="M384 225 Q394 235 404 225" fill="none" {...ink} strokeWidth={3} />
        </G>
        {/* The open book */}
        <Path d="M394 322 Q372 306 342 313 L348 290 Q376 284 394 298 Z" fill={c.white} {...ink} />
        <Path d="M394 322 Q416 306 446 313 L440 290 Q412 284 394 298 Z" fill={c.white} {...ink} />
        <Circle cx={351} cy={309} r={9} fill="#BC7D52" {...ink} />
        <Circle cx={437} cy={309} r={9} fill="#BC7D52" {...ink} />
        <Sleeve d="M352 280 Q328 296 338 309" color={c.yellow} />
        <Sleeve d="M436 280 Q460 296 450 309" color={c.yellow} />
        {/* The desk */}
        <Rect x={306} y={334} width={12} height={77} fill={c.white} {...ink} />
        <Rect x={488} y={334} width={12} height={77} fill={c.white} {...ink} />
        <Rect x={318} y={334} width={170} height={40} fill={c.green} {...ink} />
        <Rect x={286} y={320} width={232} height={17} rx={7} fill={c.white} {...ink} />
        <Rect x={470} y={306} width={40} height={13} rx={3} fill={c.pink} {...ink} />
        <Rect x={474} y={293} width={34} height={13} rx={3} fill={c.blue} {...ink} />
      </G>
    </Svg>
  );
}
