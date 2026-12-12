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
  bg: { base: '#F2F3F6', surface: '#FFFFFF', raised: '#E8EBEF', inverse: '#111418' },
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

// Mono plus one accent: primary buttons, selected tabs, links. The logo stays black or white.
const withAccent = (fill: string, soft: string, text: string, on = '#FFFFFF'): Theme => ({
  ...mono,
  text: { ...mono.text, brand: text },
  accent: { fill, on, soft, text },
  focus: text,
});

const cobalt = withAccent('#2D4BFF', '#ECEFF2', '#2D4BFF');
const ember = withAccent('#FF6A1F', '#FFEDE3', '#D9520C');
const violet = withAccent('#6E4BFF', '#EEE9FF', '#5A36F0');
const lime = withAccent('#C6F432', '#F1FBD3', '#4E6A00', '#111418');

// Dark, iOS style: black page, grey grouped cards, the hero card one step lighter.
const monoDark: Theme = {
  dark: true,
  bg: { base: '#000000', surface: '#1C1C1E', raised: '#2C2C2E', inverse: '#2C2C2E' },
  text: { primary: '#FFFFFF', secondary: '#C7C7CC', muted: '#8E8E93', disabled: '#48484A', inverse: '#FFFFFF', brand: '#FFFFFF' },
  border: { hairline: '#38383A', strong: '#48484A' },
  brand: { mark: '#FFFFFF' },
  accent: { fill: '#FFFFFF', on: '#000000', soft: '#2C2C2E', text: '#FFFFFF' },
  alert: { bg: '#FFFFFF', text: '#000000' },
  pnl: { up: '#30D158', down: '#FF453A', flat: '#8E8E93' },
  safety: { safe: '#30D158', caution: '#FFD60A', danger: '#FF453A' },
  focus: '#FFFFFF',
  onInverse: { primary: '#FFFFFF', muted: '#8E8E93', hairline: '#3A3A3C', raised: '#48484A', up: '#30D158', down: '#FF453A' },
};

export const PALETTES = { mono, monoDark, cobalt, ember, violet, lime } as const;
export type PaletteName = keyof typeof PALETTES;
