export const c = {
  ink: '#0E1B24',
  inkSoft: '#54636E',
  surface: '#F1F4F5',
  card: '#FFFFFF',
  line: '#E1E7EA',
  track: '#E6EBED',
  sun: '#FFB647',
  good: '#1B7F53',
  goodTint: '#DDF1E7',
  weak: '#C4472B',
  weakTint: '#FBE6E0',
  white: '#FFFFFF',
} as const;

export const f = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semi: 'InstrumentSans_600SemiBold',
  hindi: 'Mukta_600SemiBold',
} as const;

export type SkyName = 'dawn' | 'day' | 'dusk' | 'night';
export const SKY_ORDER: SkyName[] = ['dawn', 'day', 'dusk', 'night'];
/** Upper stops stay dark enough for white text. Only the curve sits on the lightest stop. */
export const skies: Record<SkyName, readonly [string, string, string]> = {
  dawn: ['#1B3243', '#596672', '#EFB58C'],
  day: ['#0C3A5C', '#28698E', '#A6CDDA'],
  dusk: ['#152231', '#64474E', '#E88C5C'],
  night: ['#07121A', '#11303F', '#3F7480'],
};

export function skyForHour(h: number): SkyName {
  if (h >= 5 && h < 9) return 'dawn';
  if (h >= 9 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export const PAD = 16;
