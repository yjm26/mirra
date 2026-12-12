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

// Light, iOS style: grey grouped page, white cards, one dark hero card (iOS dark grey), system green/red.
const mono: Theme = {
  dark: false,
  bg: { base: '#F2F2F7', surface: '#FFFFFF', raised: '#E5E5EA', inverse: '#1C1C1E' },
  text: { primary: '#000000', secondary: '#3C3C43', muted: '#8E8E93', disabled: '#C7C7CC', inverse: '#FFFFFF', brand: '#000000' },
  border: { hairline: '#E5E5EA', strong: '#C7C7CC' },
  brand: { mark: '#000000' },
  accent: { fill: '#000000', on: '#FFFFFF', soft: '#E5E5EA', text: '#000000' },
  alert: { bg: '#1C1C1E', text: '#FFFFFF' },
  pnl: { up: '#34C759', down: '#FF3B30', flat: '#8E8E93' },
  safety: { safe: '#34C759', caution: '#FF9500', danger: '#FF3B30' },
  focus: '#000000',
  onInverse: { primary: '#FFFFFF', muted: '#8E8E93', hairline: '#38383A', raised: '#2C2C2E', up: '#30D158', down: '#FF453A' },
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

// Dark, iOS style: black page, every grouped card the same grey.
const monoDark: Theme = {
  dark: true,
  bg: { base: '#000000', surface: '#1C1C1E', raised: '#2C2C2E', inverse: '#1C1C1E' },
  text: { primary: '#FFFFFF', secondary: '#C7C7CC', muted: '#8E8E93', disabled: '#48484A', inverse: '#FFFFFF', brand: '#FFFFFF' },
  border: { hairline: '#38383A', strong: '#48484A' },
  brand: { mark: '#FFFFFF' },
  accent: { fill: '#FFFFFF', on: '#000000', soft: '#2C2C2E', text: '#FFFFFF' },
  alert: { bg: '#FFFFFF', text: '#000000' },
  pnl: { up: '#30D158', down: '#FF453A', flat: '#8E8E93' },
  safety: { safe: '#30D158', caution: '#FFD60A', danger: '#FF453A' },
  focus: '#FFFFFF',
  onInverse: { primary: '#FFFFFF', muted: '#8E8E93', hairline: '#38383A', raised: '#2C2C2E', up: '#30D158', down: '#FF453A' },
};

export const PALETTES = { mono, monoDark, cobalt, ember, violet, lime } as const;
export type PaletteName = keyof typeof PALETTES;
