import { palette } from './palette';

// Semantic tokens: named by role, so a palette change touches one file.
const dark = {
  bg: { base: palette.graphite as string, surface: palette.graphite800 as string, raised: palette.graphite700 as string, inverse: palette.iceWhite as string },
  text: {
    primary: palette.iceWhite as string,
    secondary: palette.grey400 as string,
    muted: palette.grey500 as string,
    disabled: palette.grey600 as string,
    inverse: palette.graphite as string,
    brand: palette.silver as string,
  },
  border: { hairline: palette.graphite600 as string, strong: palette.graphite500 as string },
  brand: { mark: palette.silver as string },
  alert: { bg: palette.iceWhite as string, text: palette.graphite as string },
  pnl: { up: palette.green as string, down: palette.red as string, flat: palette.grey400 as string },
  safety: { safe: palette.green as string, caution: palette.amber as string, danger: palette.red as string },
  focus: palette.silver as string,
  // text and marks on a bg.inverse block
  onInverse: { primary: palette.graphite as string, muted: palette.grey600 as string, hairline: palette.grey400 as string, raised: palette.silver as string, up: palette.greenDeep as string, down: palette.redDeep as string },
};

const light: typeof dark = {
  bg: { base: palette.white, surface: palette.paper, raised: palette.mist, inverse: palette.graphite },
  text: {
    primary: palette.graphite,
    secondary: palette.ink600,
    muted: palette.ink500,
    disabled: palette.ink400,
    inverse: palette.white,
    brand: palette.graphite,
  },
  border: { hairline: palette.line, strong: palette.lineStrong },
  brand: { mark: palette.graphite },
  alert: { bg: palette.graphite, text: palette.white },
  pnl: { up: palette.greenDeep, down: palette.redDeep, flat: palette.ink500 },
  safety: { safe: palette.greenDeep, caution: palette.amberDeep, danger: palette.redDeep },
  focus: palette.graphite,
  onInverse: { primary: palette.white, muted: palette.grey500, hairline: palette.graphite600, raised: palette.graphite700, up: palette.green, down: palette.red },
};

// One switch for now; runtime switching needs styles built from a hook.
export const scheme: 'light' | 'dark' = 'light';
export const color = scheme === 'light' ? light : dark;

export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;

// Square edges on cards, tiles and inputs; pill stays for buttons and the nav.
export const radius = { sm: 0, md: 0, lg: 0, xl: 0, pill: 999 } as const;

// Gap between the status bar and a screen's first row.
export const screenTop = 16;

// Card: flat paper fill, no border, no shadow. Dividers inside use bg.base.
export const surface = {
  card: { backgroundColor: color.bg.surface },
  divider: color.bg.base,
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;
