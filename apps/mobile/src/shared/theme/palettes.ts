// Brand palettes. Each fills every colour role; components only read `color` from tokens.
export type Theme = {
  dark: boolean;
  bg: { base: string; surface: string; raised: string; inverse: string };
  text: { primary: string; secondary: string; muted: string; disabled: string; inverse: string; brand: string };
  border: { hairline: string; strong: string };
  brand: { mark: string };
  accent: { fill: string; on: string; soft: string; text: string };
  alert: { bg: string; text: string };
  pnl: { up: string; down: string; flat: string };
  safety: { safe: string; caution: string; danger: string };
  focus: string;
  onInverse: { primary: string; muted: string; hairline: string; raised: string; up: string; down: string };
};

// Mono: black on white. The accent variants below only change the third colour.
const mono: Theme = {
  dark: false,
  bg: { base: '#FFFFFF', surface: '#F4F6F8', raised: '#ECEFF2', inverse: '#111418' },
  text: { primary: '#111418', secondary: '#4A525A', muted: '#737C85', disabled: '#A7AFB7', inverse: '#FFFFFF', brand: '#111418' },
  border: { hairline: '#E3E7EB', strong: '#CDD3D9' },
  brand: { mark: '#111418' },
  accent: { fill: '#111418', on: '#FFFFFF', soft: '#ECEFF2', text: '#111418' },
  alert: { bg: '#111418', text: '#FFFFFF' },
  pnl: { up: '#0E9F62', down: '#E0464C', flat: '#737C85' },
  safety: { safe: '#0E9F62', caution: '#C98A00', danger: '#E0464C' },
  focus: '#111418',
  onInverse: { primary: '#FFFFFF', muted: '#8A929A', hairline: '#262B32', raised: '#22272E', up: '#3DDC97', down: '#FF6B6B' },
};

// Mono plus one accent: primary buttons, selected tabs, the mark, links.
const withAccent = (fill: string, soft: string, text: string, on = '#FFFFFF'): Theme => ({
  ...mono,
  text: { ...mono.text, brand: text },
  brand: { mark: fill },
  accent: { fill, on, soft, text },
  focus: text,
});

const cobalt = withAccent('#2D4BFF', '#E6EAFF', '#2440E0');
const ember = withAccent('#FF6A1F', '#FFEDE3', '#D9520C');
const violet = withAccent('#6E4BFF', '#EEE9FF', '#5A36F0');
const lime = withAccent('#C6F432', '#F1FBD3', '#4E6A00', '#111418');

export const PALETTES = { mono, cobalt, ember, violet, lime } as const;
export type PaletteName = keyof typeof PALETTES;
