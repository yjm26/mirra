import { Platform } from 'react-native';
import { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';

// Calm motion: short, ease-out, no bounce. Reduced-motion users get plain fades.
export const duration = { fast: 140, base: 200, slow: 280 } as const;
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
export const stagger = 40;

// Presets, not Keyframe: Keyframe entrances get stuck mid-layout on web.
export const enterUp = (index = 0) => {
  const delay = Math.min(index, 8) * stagger;
  if (Platform.OS === 'web') return FadeIn.duration(duration.base).delay(delay);
  return FadeInDown.duration(duration.base)
    .delay(delay)
    .easing(easeOut)
    .withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] })
    .reduceMotion(ReduceMotion.System);
};

export const fadeIn = FadeIn.duration(duration.base).easing(easeOut);
export const fadeOut = FadeOut.duration(duration.fast);

export const sheetSpring = { damping: 32, stiffness: 320, mass: 1, overshootClamping: true } as const;
