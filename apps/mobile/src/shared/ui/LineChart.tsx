import { useId, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, StyleSheet, View, type PointerEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { color, radius, space } from '../theme';
import { Text } from './Text';

export type ChartTip = { value: string; tone?: 'up' | 'down'; caption?: string };
export type Candle = { o: number; h: number; l: number; c: number };

// Line / candle chart with subtle vertical area fade, glowing live dot, and native-safe haptic scrubbing.
export function LineChart({
  data,
  height = 160,
  tip,
  onScrub,
  refLine,
  candles,
  endLabel,
  inverse,
}: {
  data: number[];
  height?: number;
  tip?: (i: number) => ChartTip;
  onScrub?: (i: number | null) => void;
  refLine?: { value: number; label: string };
  candles?: Candle[];
  endLabel?: string;
  inverse?: boolean;
}) {
  const gradId = useId().replace(/:/g, '');
  const [width, setWidth] = useState(0);
  const [active, setActiveRaw] = useState<number | null>(null);
  const activeRef = useRef<number | null>(null);
  const widthRef = useRef(0);
  const lastRef = useRef(Math.max(0, data.length - 1));
  lastRef.current = Math.max(0, data.length - 1);

  const scrub = !!(tip || onScrub);
  const setActive = (i: number | null) => {
    if (i === activeRef.current) return;
    activeRef.current = i;
    setActiveRaw(i);
    if (i !== null) Haptics.selectionAsync().catch(() => {});
    onScrub?.(i);
  };

  const up = (data.at(-1) ?? 0) >= (data[0] ?? 0);
  const stroke = inverse ? (up ? color.onInverse.up : color.onInverse.down) : up ? color.pnl.up : color.pnl.down;
  const ink = inverse ? color.onInverse.primary : color.text.primary;
  const span = [...(candles ? candles.flatMap((k) => [k.h, k.l]) : data), ...(refLine ? [refLine.value] : [])];
  const min = Math.min(...span);
  const max = Math.max(...span);
  const pad = 10;
  const padR = endLabel ? 78 : pad;
  const plotW = Math.max(1, width - pad - padR);
  const x = (i: number) => (i / Math.max(data.length - 1, 1)) * plotW + pad;
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (height - pad * 2);
  const last = data.length - 1;

  const linePath = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const areaPath =
    data.length > 1
      ? `${linePath} L${x(last).toFixed(1)} ${(height - 2).toFixed(1)} L${x(0).toFixed(1)} ${(height - 2).toFixed(1)} Z`
      : '';

  const pickAtX = (px: number) => {
    const w = widthRef.current;
    if (!scrub || w <= 0) return;
    const usable = Math.max(1, w - pad - padR);
    const i = Math.round(((px - pad) / usable) * lastRef.current);
    setActive(Math.max(0, Math.min(lastRef.current, i)));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => scrub && Platform.OS !== 'web',
        onMoveShouldSetPanResponder: (_evt, g) => scrub && Platform.OS !== 'web' && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: (evt) => pickAtX(evt.nativeEvent.locationX),
        onPanResponderMove: (evt) => pickAtX(evt.nativeEvent.locationX),
        onPanResponderRelease: () => setActive(null),
        onPanResponderTerminate: () => setActive(null),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scrub, padR],
  );

  const pickWeb = (e: PointerEvent) => {
    if (!scrub || width <= 0) return;
    pickAtX(e.nativeEvent.offsetX);
  };

  const t = active !== null && tip ? tip(active) : null;
  const TIP_W = 168;

  return (
    <View
      style={[{ height }, scrub ? styles.scrub : null]}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        widthRef.current = w;
        setWidth(w);
      }}
      {...(Platform.OS !== 'web' && scrub ? panResponder.panHandlers : {})}
      onPointerMove={Platform.OS === 'web' && scrub ? pickWeb : undefined}
      onPointerDown={Platform.OS === 'web' && scrub ? pickWeb : undefined}
      onPointerLeave={Platform.OS === 'web' && scrub ? () => setActive(null) : undefined}
      onPointerUp={Platform.OS === 'web' && scrub ? (e) => (e.nativeEvent.pointerType === 'mouse' ? null : setActive(null)) : undefined}
      onPointerCancel={Platform.OS === 'web' && scrub ? () => setActive(null) : undefined}
      accessibilityRole="image"
      accessibilityLabel={up ? 'Chart trending up' : 'Chart trending down'}
    >
      {width > 0 && data.length > 1 ? (
        <Svg width={width} height={height} pointerEvents="none">
          <Defs>
            <LinearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
              <Stop offset="85%" stopColor={stroke} stopOpacity="0.02" />
              <Stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </LinearGradient>
          </Defs>

          {refLine ? null : (
            <Line
              x1={0}
              x2={width}
              y1={y(data[0]!)}
              y2={y(data[0]!)}
              stroke={inverse ? color.onInverse.hairline : color.border.strong}
              strokeDasharray="3 5"
              strokeWidth={1}
            />
          )}
          {refLine ? (
            <Line
              x1={0}
              x2={width}
              y1={y(refLine.value)}
              y2={y(refLine.value)}
              stroke={color.text.muted}
              strokeDasharray="4 4"
              strokeWidth={1}
            />
          ) : null}

          {candles ? (
            candles.map((k, i) => {
              const fill = k.c >= k.o ? color.pnl.up : color.pnl.down;
              return (
                <Line
                  key={`w${i}`}
                  x1={x(i)}
                  x2={x(i)}
                  y1={y(k.h)}
                  y2={y(k.l)}
                  stroke={fill}
                  strokeWidth={1.25}
                  opacity={active !== null && i !== active ? 0.4 : 1}
                />
              );
            })
          ) : (
            <>
              <Path d={areaPath} fill={`url(#area-${gradId})`} opacity={active !== null ? 0.35 : 1} />
              <Path
                d={linePath}
                stroke={stroke}
                strokeWidth={2.25}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={active !== null ? 0.35 : 1}
              />
            </>
          )}

          {candles
            ? candles.map((k, i) => {
                const cw = Math.max(2, (plotW / candles.length) * 0.62);
                const top = y(Math.max(k.o, k.c));
                return (
                  <Rect
                    key={`b${i}`}
                    x={x(i) - cw / 2}
                    y={top}
                    width={cw}
                    height={Math.max(1.5, y(Math.min(k.o, k.c)) - top)}
                    rx={1}
                    fill={k.c >= k.o ? color.pnl.up : color.pnl.down}
                    opacity={active !== null && i !== active ? 0.4 : 1}
                  />
                );
              })
            : null}

          {active !== null && !candles ? (
            <>
              <Path
                d={data
                  .slice(0, active + 1)
                  .map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
                  .join(' ')}
                stroke={stroke}
                strokeWidth={2.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Line x1={x(active)} x2={x(active)} y1={0} y2={height} stroke={ink} strokeWidth={1} strokeDasharray="3 3" opacity={0.45} />
              <Circle cx={x(active)} cy={y(data[active]!)} r={9} fill={stroke} opacity={0.18} />
              <Circle cx={x(active)} cy={y(data[active]!)} r={4.5} fill={inverse ? color.bg.inverse : color.bg.base} stroke={stroke} strokeWidth={2.5} />
            </>
          ) : active !== null ? (
            <Line x1={x(active)} x2={x(active)} y1={0} y2={height} stroke={ink} strokeWidth={1} opacity={0.4} />
          ) : candles ? null : (
            <>
              <Circle cx={x(last)} cy={y(data[last]!)} r={9} fill={stroke} opacity={0.18} />
              <Circle cx={x(last)} cy={y(data[last]!)} r={4} fill={stroke} />
            </>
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

      {endLabel && width > 0 && active === null ? (
        <View pointerEvents="none" style={[styles.end, { backgroundColor: stroke, top: Math.max(0, Math.min(height - 24, y(data[last]!) - 12)) }]}>
          <Text variant="caption" style={{ color: color.dark ? '#0A0B0D' : '#FFFFFF', fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {endLabel}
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
  ref: { position: 'absolute', left: 0, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1, borderColor: color.border.strong, backgroundColor: color.bg.surface, borderRadius: 6 },
  end: { position: 'absolute', right: 0, paddingHorizontal: 8, height: 22, borderRadius: 6, justifyContent: 'center' },
  tip: { position: 'absolute', top: -space[2], paddingHorizontal: space[3], paddingVertical: space[2], backgroundColor: color.bg.inverse, borderWidth: 1, borderColor: color.border.hairline, gap: 2, borderRadius: radius.sm },
});
