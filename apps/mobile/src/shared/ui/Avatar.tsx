import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { color } from '../theme';

// Wallet identicon: 5×5 mirrored grid from the address, silver on graphite.
function cells(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out: [number, number][] = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 3; x++) {
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      if ((h >>> 7) & 1) {
        out.push([x, y]);
        if (x < 2) out.push([4 - x, y]);
      }
    }
  return out;
}

// bg/fg override the theme, for share cards that keep their own colours.
export function Avatar({ seed, size = 44, bg = color.bg.raised, fg = color.brand.mark }: { seed: string; size?: number; bg?: string; fg?: string }) {
  const unit = (size * 0.56) / 5;
  const pad = (size - unit * 5) / 2;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, overflow: 'hidden' }}>
      <Svg width={size} height={size}>
        {cells(seed).map(([x, y]) => (
          <Rect key={`${x}-${y}`} x={pad + x * unit} y={pad + y * unit} width={unit + 0.5} height={unit + 0.5} fill={fg} />
        ))}
      </Svg>
    </View>
  );
}
