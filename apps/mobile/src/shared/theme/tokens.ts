import { Appearance as RNAppearance } from 'react-native';
import { storage } from '../lib/storage';
import { PALETTES, type PaletteName } from './palettes';

// Dark obsidian by default; Settings > Appearance can pick Light or System. Read once at launch.
export type Appearance = 'system' | 'light' | 'dark';
export const APPEARANCE_KEY = 'mirra-appearance';
export const appearance: Appearance = (() => {
  const v = storage.getItem(APPEARANCE_KEY);
  return v === 'system' || v === 'light' ? v : 'dark';
})();
const systemDark = RNAppearance.getColorScheme() === 'dark';
const BRAND: PaletteName = (appearance === 'system' ? systemDark : appearance === 'dark') ? 'monoDark' : 'mono';
// Dev builds on web can preview another palette with ?palette=name.
const preview = (() => {
  if (!__DEV__ || typeof window === 'undefined' || !window.location?.search) return null;
  const p = new URLSearchParams(window.location.search).get('palette');
  return p && p in PALETTES ? (p as PaletteName) : null;
})();
export const paletteName: PaletteName = preview ?? BRAND;
export const color = PALETTES[paletteName];
export const scheme: 'light' | 'dark' = color.dark ? 'dark' : 'light';

export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;

// Square edges everywhere: cards, buttons, inputs, nav.
export const radius = { sm: 10, md: 14, lg: 18, xl: 22, pill: 999 } as const;

// Gap between the status bar and a screen's first row.
export const screenTop = 16;

// Card: flat paper fill, no border, no shadow. Dividers inside use bg.base.
export const surface = {
  card: { backgroundColor: color.bg.surface, borderRadius: radius.lg },
  divider: color.bg.base,
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;
