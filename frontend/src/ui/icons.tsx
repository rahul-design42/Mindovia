import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { c } from './theme';

/** Line icons on a 24 px grid, drawn for this design. */
const shapes = {
  file: (
    <>
      <Path d="M6 3h8l4 4v14H6z" />
      <Path d="M14 3v4h4" />
    </>
  ),
  target: (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Circle cx={12} cy={12} r={3.5} />
    </>
  ),
  building: <Path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3" />,
  next: <Path d="M5 12h14M13 6l6 6-6 6" />,
  back: <Path d="M19 12H5M11 6l-6 6 6 6" />,
  grad: (
    <>
      <Path d="M12 4 2 9l10 5 10-5z" />
      <Path d="M6 11.5V16c3.5 2.5 8.5 2.5 12 0v-4.5M22 9v6" />
    </>
  ),
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  book: (
    <>
      <Path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z" />
      <Path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20" />
    </>
  ),
  mail: (
    <>
      <Rect x={3} y={5} width={18} height={14} rx={2} />
      <Path d="m3 7 9 6 9-6" />
    </>
  ),
  clock: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  bell: (
    <>
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <Path d="M10 21h4" />
    </>
  ),
  pencil: <Path d="M4 20l1-4L16 5l3 3L8 19z" />,
  home: <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  chat: <Path d="M4 5h16v11H9l-5 4z" />,
  person: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
    </>
  ),
  horn: <Path d="M4 10v4l3 .5V9.5zM7 9.5 19 5v14L7 14.5M9 15v4h3v-3" />,
  people: (
    <>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5" />
      <Path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2.2.6 3.5 2.3 3.5 5.2" />
    </>
  ),
  shield: <Path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
  gear: (
    <>
      <Path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <Circle cx={12} cy={12} r={3} />
    </>
  ),
  flag: <Path d="M5 21V4h11l-2 4 2 4H5" />,
  chart: <Path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3" />,
  chevron: <Path d="m9 6 6 6-6 6" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="m16 16 4.5 4.5" />
    </>
  ),
  star: <Path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z" />,
  upload: <Path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  info: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.5" />
    </>
  ),
  share: <Path d="M14 5l7 6-7 6v-3.5c-5 0-8.5 1.5-11 5 1-6 4.5-9.5 11-10z" />,
  filter: <Path d="M4 5h16l-6 7v6l-4 2v-8z" />,
  alert: (
    <>
      <Path d="M12 4 2.5 20h19z" />
      <Path d="M12 10v4M12 17v.5" />
    </>
  ),
  rupee: <Path d="M7 4h11M7 9h11M7 4h3.5a5 5 0 0 1 0 10H7l8 7" />,
  grip: <Path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />,
  trash: <Path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />,
  image: (
    <>
      <Rect x={3} y={5} width={18} height={14} rx={2} />
      <Path d="m3 16 5-5 4 4 3-3 6 6" />
      <Circle cx={15.5} cy={9.5} r={1.3} />
    </>
  ),
  lock: (
    <>
      <Rect x={5} y={11} width={14} height={10} rx={2} />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  globe: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  calendar: (
    <>
      <Rect x={4} y={5} width={16} height={16} rx={2} />
      <Path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  eye: (
    <>
      <Path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
      <Circle cx={12} cy={12} r={2.5} />
    </>
  ),
  grid: (
    <>
      <Rect x={4} y={4} width={6} height={6} />
      <Rect x={14} y={4} width={6} height={6} />
      <Rect x={4} y={14} width={6} height={6} />
      <Rect x={14} y={14} width={6} height={6} />
    </>
  ),
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  bookmark: <Path d="M6 3h12v18l-6-4.5L6 21z" />,
  play: <Path d="M7 4.5v15l12-7.5z" />,
  download: <Path d="M12 4v12M7 11l5 5 5-5M4 20h16" />,
  down: <Path d="m6 9 6 6 6-6" />,
  clip: <Path d="M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7L10.2 16.6a1.7 1.7 0 0 1-2.4-2.4L14.5 7.5" />,
  copy: (
    <>
      <Rect x={8} y={8} width={12} height={12} rx={2} />
      <Path d="M16 8V4H4v12h4" />
    </>
  ),
  mute: (
    <>
      <Path d="M6 16V11a6 6 0 0 1 9-5.2M18 11v5l2 2H8" />
      <Path d="M10 21h4M4 4l16 16" />
    </>
  ),
  more: <Path d="M5 12h.01M12 12h.01M19 12h.01" />,
  send: <Path d="M4 12 20 4l-6 16-3-7z" />,
  exit: <Path d="M10 4H5v16h5M15 8l4 4-4 4M9 12h10" />,
  block: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="m5.5 5.5 13 13" />
    </>
  ),
  key: (
    <>
      <Circle cx={8} cy={14} r={4} />
      <Path d="m11 11 9-9M16 6l3 3" />
    </>
  ),
};

export type IconName = keyof typeof shapes;

export function Icon({
  name,
  size = 22,
  color = c.ink,
  stroke = 2.25,
  filled,
}: {
  name: IconName;
  size?: number;
  color?: string;
  stroke?: number;
  filled?: boolean;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ flexShrink: 0 }}
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </Svg>
  );
}
