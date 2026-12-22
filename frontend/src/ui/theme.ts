/** Mindoviaa design values. Taken from the approved design; change them here, not in screens. */
export const c = {
  ink: '#1A1A1A',
  soft: '#4A4436',
  link: '#4A2FE0',
  cream: '#FFF4D6',
  white: '#FFFFFF',
  line: '#EADFBF',
  yellow: '#FFD23F',
  blue: '#7CD4FF',
  green: '#8BE8A9',
  purple: '#C9B8FF',
  coral: '#FFB199',
  pink: '#FF5FA2',
  /** Status text and marks: dark enough to read on cream and white. */
  good: '#177A3E',
  bad: '#C62828',
} as const;

export type Weight = 500 | 600 | 700 | 800;

/** Baloo 2 covers Latin and Devanagari, so Hindi text needs no separate font. */
export const font: Record<Weight, string> = {
  500: 'Baloo2_500Medium',
  600: 'Baloo2_600SemiBold',
  700: 'Baloo2_700Bold',
  800: 'Baloo2_800ExtraBold',
};

/** Hard offset shadow used by cards and buttons. */
export const shadow = (n: number) => ({ boxShadow: `${n}px ${n}px 0px ${c.ink}` });
