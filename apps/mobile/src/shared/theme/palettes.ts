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

// Light, crisp monochrome ink: clean alabaster page, pure white cards, high-contrast emerald/crimson PnL.
const mono: Theme = {
  dark: false,
  bg: { base: '#F5F5F7', surface: '#FFFFFF', raised: '#EBEBEF', inverse: '#0A0B0D' },
  text: { primary: '#0A0B0D', secondary: '#4A4D57', muted: '#7C808D', disabled: '#B8BCC8', inverse: '#FFFFFF', brand: '#0A0B0D' },
  border: { hairline: 'rgba(10,11,13,0.08)', strong: 'rgba(10,11,13,0.16)' },
  brand: { mark: '#0A0B0D' },
  accent: { fill: '#0A0B0D', on: '#FFFFFF', soft: 'rgba(10,11,13,0.07)', text: '#0A0B0D' },
  alert: { bg: '#0A0B0D', text: '#FFFFFF' },
  pnl: { up: '#0D9F5C', down: '#DC2F3B', flat: '#7C808D' },
  safety: { safe: '#0D9F5C', caution: '#D97706', danger: '#DC2F3B' },
  focus: '#0A0B0D',
  onInverse: { primary: '#F5F6F8', muted: '#717784', hairline: 'rgba(255,255,255,0.09)', raised: '#1E2127', up: '#1CD468', down: '#F04752' },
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

// Dark, deep charcoal-obsidian canvas: timeless monochrome ink + platinum CTA, emerald/crimson strictly for PnL.
const monoDark: Theme = {
  dark: true,
  bg: { base: '#0A0B0D', surface: '#121417', raised: '#1B1E23', inverse: '#16191E' },
  text: { primary: '#F5F6F8', secondary: '#B0B5BF', muted: '#717784', disabled: '#42464F', inverse: '#0A0B0D', brand: '#F5F6F8' },
  border: { hairline: 'rgba(255,255,255,0.075)', strong: 'rgba(255,255,255,0.15)' },
  brand: { mark: '#F5F6F8' },
  accent: { fill: '#F5F6F8', on: '#0A0B0D', soft: 'rgba(255,255,255,0.10)', text: '#F5F6F8' },
  alert: { bg: '#F5F6F8', text: '#0A0B0D' },
  pnl: { up: '#1CD468', down: '#F04752', flat: '#717784' },
  safety: { safe: '#1CD468', caution: '#F5A623', danger: '#F04752' },
  focus: '#F5F6F8',
  onInverse: { primary: '#F5F6F8', muted: '#717784', hairline: 'rgba(255,255,255,0.08)', raised: '#1E2127', up: '#1CD468', down: '#F04752' },
};

export const PALETTES = { mono, monoDark, cobalt, ember, violet, lime } as const;
export type PaletteName = keyof typeof PALETTES;
