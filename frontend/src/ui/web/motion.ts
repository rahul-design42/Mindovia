import { web } from '@/ui/wide';

type Move =
  | 'rise' | 'pop' | 'float' | 'sway' | 'plane' | 'strip' | 'reveal' | 'marker'
  | 'arm' | 'teacher' | 'student' | 'blink' | 'draw' | 'fill' | 'sheet' | 'tick' | 'hand';

/** How a part of the first page and of the sign-in pages moves. Only in a browser; see MOTION. */
export const move = (name: Move, delay = 0) => (web ? ({ dataSet: { move: name }, ...(delay ? { style: { animationDelay: `${delay}ms` } } : null) } as object) : null);
/** The eyes of the two people. They shut them while a password is typed. */
export const eyes = (state: 'open' | 'shut') => (web ? ({ dataSet: { eyes: state } } as object) : null);

/** Put into every page by app/+html.tsx. Nothing moves for who has asked the computer for less movement. */
export const MOTION = `
[data-eyes=shut] { opacity: 0; }
body:has(input[type=password]:focus) [data-eyes=open] { opacity: 0; }
body:has(input[type=password]:focus) [data-eyes=shut] { opacity: 1; }
[data-move=marker] { background: linear-gradient(#FFD23F, #FFD23F) 0 82% / 100% 34% no-repeat; }
@media (max-height: 799px) { [data-roomy] { display: none !important; } }
[data-left] { container-type: size; }
[data-left] > * { visibility: hidden; }
@container (min-height: 100px) { [data-left] > * { visibility: visible; } }
svg [data-move] { transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: no-preference) {
  [data-move=rise] { animation: m-rise .6s cubic-bezier(.2,.8,.3,1) backwards; }
  [data-move=pop] { animation: m-pop .6s cubic-bezier(.3,1.6,.5,1) backwards; }
  [data-move=float] { animation: m-float 3.6s ease-in-out infinite alternate; }
  [data-move=sway] { animation: m-sway 3s ease-in-out infinite alternate; }
  [data-move=plane] { animation: m-plane 7s ease-in-out infinite; }
  [data-move=marker] { animation: m-marker .8s .5s ease-out backwards; }
  [data-move=strip] { animation: m-strip 90s linear infinite; }
  [data-move=strip]:hover { animation-play-state: paused; }
  svg [data-move=arm] { transform-box: view-box; transform-origin: 154px 184px; animation: m-arm 2.6s ease-in-out infinite alternate; }
  svg [data-move=teacher] { transform-box: view-box; transform-origin: 120px 150px; animation: m-head 3.4s ease-in-out infinite alternate; }
  svg [data-move=student] { transform-box: view-box; transform-origin: 394px 246px; animation: m-nod 4.2s ease-in-out infinite alternate; }
  svg [data-move=blink] { animation: m-blink 4.5s linear infinite; }
  svg [data-move=draw] { stroke-dasharray: 1; animation: m-draw 10s ease-in-out infinite; }
  svg [data-move=fill] { animation: m-fill 10s ease-in-out infinite; }
  svg [data-move=sheet] { animation: m-sheet 3s ease-in-out infinite; }
  svg [data-move=tick] { animation: m-tick 3.6s ease-out infinite; }
  svg [data-move=hand] { transform-box: view-box; transform-origin: 60px 64px; animation: m-turn 6s linear infinite; }
  @supports (animation-timeline: view()) {
    [data-move=reveal] { animation: m-reveal linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; }
  }
}
@keyframes m-rise { from { opacity: 0; transform: translateY(22px); } }
@keyframes m-reveal { from { opacity: 0; transform: translateY(44px); } to { opacity: 1; transform: none; } }
@keyframes m-pop { from { opacity: 0; transform: scale(.4) rotate(-20deg); } }
@keyframes m-float { from { transform: translateY(6px) rotate(-3deg); } to { transform: translateY(-9px) rotate(4deg); } }
@keyframes m-sway { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
@keyframes m-plane { 0%, 100% { transform: translate(0, 0) rotate(0deg); } 30% { transform: translate(16px, -14px) rotate(7deg); } 65% { transform: translate(-12px, 7px) rotate(-6deg); } }
@keyframes m-marker { from { background-size: 0% 34%; } }
@keyframes m-strip { to { transform: translateX(-50%); } }
@keyframes m-arm { from { transform: rotate(-4deg); } to { transform: rotate(7deg); } }
@keyframes m-head { from { transform: rotate(-2.5deg); } to { transform: rotate(3deg); } }
@keyframes m-nod { 0%, 35% { transform: rotate(-3deg); } 65%, 100% { transform: translateY(2px) rotate(3deg); } }
@keyframes m-blink { 0%, 93%, 100% { transform: scaleY(1); } 96% { transform: scaleY(.08); } }
@keyframes m-draw { 0% { stroke-dashoffset: 1; } 18%, 92% { stroke-dashoffset: 0; opacity: 1; } 98%, 100% { stroke-dashoffset: 0; opacity: 0; } }
@keyframes m-fill { 0%, 16% { opacity: 0; } 24%, 92% { opacity: 1; } 98%, 100% { opacity: 0; } }
@keyframes m-sheet { 0% { transform: translateY(12px); opacity: 0; } 30%, 80% { transform: none; opacity: 1; } 100% { transform: translateY(-10px); opacity: 0; } }
@keyframes m-tick { 0%, 8% { transform: scale(0); } 20%, 92% { transform: scale(1); } 100% { transform: scale(0); } }
@keyframes m-turn { to { transform: rotate(360deg); } }
`;
