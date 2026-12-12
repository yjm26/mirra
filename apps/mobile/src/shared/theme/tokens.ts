import { PALETTES, type PaletteName } from './palettes';

// The app's palette. Dev builds on web can preview another with ?palette=name.
const BRAND: PaletteName = 'cobalt';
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
export const radius = { sm: 0, md: 0, lg: 0, xl: 0, pill: 0 } as const;

// Gap between the status bar and a screen's first row.
export const screenTop = 16;

// Card: flat paper fill, no border, no shadow. Dividers inside use bg.base.
export const surface = {
  card: { backgroundColor: color.bg.surface },
  divider: color.bg.base,
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;
