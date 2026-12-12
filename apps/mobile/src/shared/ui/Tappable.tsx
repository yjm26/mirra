import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { color } from '../theme';

// Pressable with a hover tint (web, mouse, trackpad) and a press dim.
// `bleed` pads list rows sideways so the tint reaches past the text.
export function Tappable({ style, hoverColor = color.bg.surface, bleed = 0, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; hoverColor?: string; bleed?: number }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      {...rest}
      onHoverIn={(e) => (setHover(true), rest.onHoverIn?.(e))}
      onHoverOut={(e) => (setHover(false), rest.onHoverOut?.(e))}
      style={({ pressed }) => [
        bleed ? { marginHorizontal: -bleed, paddingHorizontal: bleed } : null,
        style,
        hover && { backgroundColor: hoverColor },
        pressed && { opacity: 0.75, transform: [{ scale: 0.985 }] },
        { cursor: 'pointer', transitionDuration: '120ms', transitionProperty: 'background-color, opacity, transform' } as ViewStyle,
      ]}
    />
  );
}
