import type { TextStyle } from 'react-native';

// Font files loaded in providers/fonts.ts under these family names.
export const fontFamily = {
  display: 'Switzer-Semibold',
  light: 'Switzer-Light',
  regular: 'Switzer-Regular',
  medium: 'Switzer-Medium',
} as const;

export const fontAssets = {
  [fontFamily.display]: require('../../../assets/fonts/Switzer-Semibold.ttf'),
  [fontFamily.light]: require('../../../assets/fonts/Switzer-Light.ttf'),
  [fontFamily.regular]: require('../../../assets/fonts/Switzer-Regular.ttf'),
  [fontFamily.medium]: require('../../../assets/fonts/Switzer-Medium.ttf'),
};

const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const type = {
  display: { fontFamily: fontFamily.display, fontSize: 36, lineHeight: 40, letterSpacing: -1.2 },
  title: { fontFamily: fontFamily.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  heading: { fontFamily: fontFamily.display, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  number: { fontFamily: fontFamily.light, fontSize: 32, lineHeight: 38, letterSpacing: -0.5, ...tabular },
  numberSm: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 20, ...tabular },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
