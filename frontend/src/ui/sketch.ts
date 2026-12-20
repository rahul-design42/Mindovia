/*
 * The moving logo: the M stands still and only its right leg, the end of the pencil, moves. It leans over to the
 * left end of the line, sweeps to the right and draws it, stands upright for a moment as the logo, and goes back.
 * Here is only how it goes. In a browser it becomes CSS, which also runs while the app itself is still loading; on
 * a phone `ui/logo.tsx` gives the same steps to Animated.
 */

/** The line under the M, on a sheet of 100 by 100. */
const FROM = [8, 93], ONE = [30, 99], TWO = [62, 98], TO = [83, 88];
export const LINE = `M${FROM.join(' ')} C${ONE.join(' ')} ${TWO.join(' ')} ${TO.join(' ')}`;
export const TURN = 2600;
/** It comes a moment late, so that it does not flash where things are there at once. */
export const LATE = 250;

const on = (t: number) => [0, 1].map((i) => (1 - t) ** 3 * FROM[i] + 3 * (1 - t) ** 2 * t * ONE[i] + 3 * (1 - t) * t * t * TWO[i] + t ** 3 * TO[i]);
/** Points at the same distance from each other, so that the pencil and the line keep together. */
const points = (() => {
  const fine = Array.from({ length: 201 }, (_, i) => on(i / 200));
  const far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  return (share: number) => fine[Math.max(0, far.findIndex((f) => f >= share * far[200] - 1e-6))];
})();

const DRAWN = 0.52, STAND = 0.7, BACK = 0.93;
const soft = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);

/** The leg turns around the right top corner of the M. From there to the point it is 64 long, 28 of it the yellow part. */
export const CORNER = [83, 24];
const REACH = TO[1] - CORNER[1];
const SHAFT = 28;
/** How the leg has to stand to put its point there. `more`: how much longer it gets. */
const reach = ([x, y]: number[]) => ({
  turn: (Math.atan2(CORNER[0] - x, y - CORNER[1]) * 180) / Math.PI,
  more: Math.hypot(x - CORNER[0], y - CORNER[1]) - REACH,
});

export type Step = { at: number; turn: number; more: number; line: number };
/** `line`: 1 nothing is drawn yet, 0 all of it, -1 taken away again from its beginning. */
export const STEPS: Step[] = [];
for (let i = 0; i <= 20; i++) {
  const share = soft(i / 20);
  STEPS.push({ at: (i / 20) * DRAWN, ...reach(points(share)), line: 1 - share });
}
for (let i = 0; i <= 16; i++) {
  const share = soft(i / 16);
  // Lifted off the paper on its way back.
  const [x, y] = points(1 - share);
  STEPS.push({ at: STAND + (i / 16) * (BACK - STAND), ...reach([x, y - 9 * Math.sin((i / 16) * Math.PI)]), line: -share });
}
STEPS.push({ at: 1, ...reach(FROM), line: -1 });
export const stretch = (more: number) => (SHAFT + more) / SHAFT;

const n = (v: number) => +v.toFixed(3);
/** A round end shows even on a line without length. So what is not there is also made invisible. */
export const seen = (line: number) => (line > 0.995 || line < -0.97 ? 0 : 1);
const frames = (name: string, of: (s: Step) => string) => `@keyframes sketch-${name} { ${STEPS.map((s) => `${n(s.at * 100)}% { ${of(s)} }`).join(' ')} }`;
export const SKETCH = `
[data-sketch=shaft], [data-sketch=tip] { transform-origin: ${CORNER[0]}% ${CORNER[1]}%; }
[data-sketch=line] { stroke-dasharray: 1 2; }
[data-sketch=all] { animation: sketch-in 200ms ${LATE}ms ease-out backwards; }
@keyframes sketch-in { from { opacity: 0; } }
@media (prefers-reduced-motion: no-preference) {
${['shaft', 'tip', 'line'].map((name) => `  [data-sketch=${name}] { animation: sketch-${name} ${TURN}ms linear infinite; }`).join('\n')}
}
${frames('shaft', (s) => `transform: rotate(${n(s.turn)}deg) scaleY(${n(stretch(s.more))});`)}
${frames('tip', (s) => `transform: rotate(${n(s.turn)}deg) translateY(${n(s.more)}%);`)}
${frames('line', (s) => `stroke-dashoffset: ${n(s.line)}; opacity: ${seen(s.line)};`)}
`;
