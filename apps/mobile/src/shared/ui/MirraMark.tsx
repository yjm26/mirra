import Svg, { Path } from 'react-native-svg';
import { color } from '../theme';

export const MARK_PATH =
  'M8 86C6 52 12 14 30 10C42 8 47 28 50 44C53 28 58 8 70 10C88 14 94 52 92 86C92 92 88 94 83 92C72 86 60 62 50 62C40 62 28 86 17 92C12 94 8 92 8 86Z';

export function MirraMark({ size = 32, fill = color.brand.mark }: { size?: number; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={MARK_PATH} fill={fill} />
    </Svg>
  );
}
