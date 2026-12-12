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

// Cobalt on graphite: the dark theme. Soft text, never pure white on pure black.
const cobaltDark: Theme = {
  dark: true,
  bg: { base: '#0E1116', surface: '#161A21', raised: '#1E232C', inverse: '#EEF1F5' },
  text: { primary: '#EEF1F5', secondary: '#A9B1BC', muted: '#7C8591', disabled: '#4D5560', inverse: '#0E1116', brand: '#EEF1F5' },
  border: { hairline: '#232933', strong: '#323A46' },
  brand: { mark: '#EEF1F5' },
  accent: { fill: '#4462FF', on: '#FFFFFF', soft: '#1E232C', text: '#EEF1F5' },
  alert: { bg: '#4462FF', text: '#FFFFFF' },
  pnl: { up: '#3DD68C', down: '#FF6B6B', flat: '#7C8591' },
  safety: { safe: '#3DD68C', caution: '#F5C04A', danger: '#FF6B6B' },
  focus: '#4462FF',
  onInverse: { primary: '#0E1116', muted: '#4D5560', hairline: '#A9B1BC', raised: '#D5DAE1', up: '#0E9F62', down: '#E0464C' },
};

export const PALETTES = { mono, cobalt, cobaltDark, ember, violet, lime } as const;
export type PaletteName = keyof typeof PALETTES;
