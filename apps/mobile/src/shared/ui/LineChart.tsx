import { useState } from 'react';
import { StyleSheet, View, type PointerEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { color, space } from '../theme';
import { Text } from './Text';

export type ChartTip = { value: string; tone?: 'up' | 'down'; caption?: string };

// Flat line chart: one stroke, dashed start line, dot on the latest value.
// Hovering (web) or dragging (touch) marks a point: `onScrub` gets its index, `tip` draws a label.
export function LineChart({ data, height = 160, tip, onScrub, refLine }: { data: number[]; height?: number; tip?: (i: number) => ChartTip; onScrub?: (i: number | null) => void; refLine?: { value: number; label: string } }) {
  const [width, setWidth] = useState(0);
  const [active, setActiveRaw] = useState<number | null>(null);
  const scrub = !!(tip || onScrub);
  const setActive = (i: number | null) => {
    if (i === active) return;
    setActiveRaw(i);
    onScrub?.(i);
  };
  const up = (data.at(-1) ?? 0) >= (data[0] ?? 0);
  const stroke = up ? color.pnl.up : color.pnl.down;
  const span = refLine ? [...data, refLine.value] : data;
  const min = Math.min(...span);
  const max = Math.max(...span);
  const pad = 8;
  const x = (i: number) => (i / Math.max(data.length - 1, 1)) * (width - pad * 2) + pad;
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (height - pad * 2);
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = data.length - 1;

  const pick = (e: PointerEvent) => {
    if (!scrub || width <= 0) return;
    const px = e.nativeEvent.offsetX;
    const i = Math.round(((px - pad) / (width - pad * 2)) * last);
    setActive(Math.max(0, Math.min(last, i)));
  };
  const t = active !== null && tip ? tip(active) : null;
  const TIP_W = 168;

  return (
    <View
      style={[{ height }, scrub ? styles.scrub : null]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onPointerMove={scrub ? pick : undefined}
      onPointerDown={scrub ? pick : undefined}
      onPointerLeave={scrub ? () => setActive(null) : undefined}
      onPointerUp={scrub ? (e) => (e.nativeEvent.pointerType === 'mouse' ? null : setActive(null)) : undefined}
      onPointerCancel={scrub ? () => setActive(null) : undefined}
      accessibilityRole="image"
      accessibilityLabel={up ? 'Chart trending up' : 'Chart trending down'}
    >
      {width > 0 && data.length > 1 ? (
        <Svg width={width} height={height} pointerEvents="none">
          {refLine ? null : <Line x1={0} x2={width} y1={y(data[0]!)} y2={y(data[0]!)} stroke={color.border.strong} strokeDasharray="3 5" strokeWidth={1} />}
          {refLine ? <Line x1={0} x2={width} y1={y(refLine.value)} y2={y(refLine.value)} stroke={color.text.muted} strokeDasharray="4 4" strokeWidth={1} /> : null}
          <Path d={d} stroke={stroke} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={active !== null ? 0.45 : 1} />
          {active !== null ? (
            <>
              <Path d={data.slice(0, active + 1).map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')} stroke={stroke} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Line x1={x(active)} x2={x(active)} y1={0} y2={height} stroke={color.text.primary} strokeWidth={1} />
              <Circle cx={x(active)} cy={y(data[active]!)} r={5} fill={color.bg.base} stroke={stroke} strokeWidth={2} />
            </>
          ) : (
            <Circle cx={x(last)} cy={y(data[last]!)} r={4} fill={stroke} />
          )}
        </Svg>
      ) : null}
      {refLine && width > 0 ? (
        <View pointerEvents="none" style={[styles.ref, { top: Math.min(height - 22, y(refLine.value) + 4) }]}>
          <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
            {refLine.label}
          </Text>
        </View>
      ) : null}
      {t && active !== null ? (
        <View pointerEvents="none" style={[styles.tip, { width: TIP_W, left: Math.max(0, Math.min(width - TIP_W, x(active) - TIP_W / 2)) }]}>
          <Text variant="numberSm" tone={t.tone === 'up' ? 'onInverseUp' : t.tone === 'down' ? 'onInverseDown' : 'onInverse'}>
            {t.value}
          </Text>
          {t.caption ? (
            <Text variant="caption" tone="onInverseMuted" numberOfLines={1}>
              {t.caption}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scrub: { cursor: 'crosshair', userSelect: 'none' } as object,
  ref: { position: 'absolute', left: 0, paddingHorizontal: 6, paddingVertical: 1, borderWidth: 1, borderColor: color.border.strong, backgroundColor: color.bg.base },
  tip: { position: 'absolute', top: -space[2], paddingHorizontal: space[3], paddingVertical: space[2], backgroundColor: color.bg.inverse, gap: 2 },
});
