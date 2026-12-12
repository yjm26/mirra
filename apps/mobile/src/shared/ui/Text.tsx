import { Text as RNText, type TextProps } from 'react-native';
import { color, type, type TypeVariant } from '../theme';

type Tone = 'primary' | 'secondary' | 'muted' | 'inverse' | 'brand' | 'up' | 'down' | 'onInverse' | 'onInverseMuted' | 'onInverseUp' | 'onInverseDown';

const toneColor: Record<Tone, string> = {
  primary: color.text.primary,
  secondary: color.text.secondary,
  muted: color.text.muted,
  inverse: color.text.inverse,
  brand: color.text.brand,
  up: color.pnl.up,
  down: color.pnl.down,
  onInverse: color.onInverse.primary,
  onInverseMuted: color.onInverse.muted,
  onInverseUp: color.onInverse.up,
  onInverseDown: color.onInverse.down,
};

export type AppTextProps = TextProps & { variant?: TypeVariant; tone?: Tone; align?: 'left' | 'center' | 'right' };

export function Text({ variant = 'body', tone = 'primary', align, style, ...rest }: AppTextProps) {
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      style={[type[variant], { color: toneColor[tone], textAlign: align }, style]}
      {...rest}
    />
  );
}
