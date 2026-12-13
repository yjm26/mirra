import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { SafetyLevel } from '@mirra/core';
import { color, radius, space } from '../theme';
import { formatSignedUsd } from '../lib/format';
import { Text, type AppTextProps } from './Text';

const safetyLabel: Record<SafetyLevel, string> = { safe: 'Safe', caution: 'Caution', danger: 'Risky' };

export function SafetyBadge({ level }: { level: SafetyLevel }) {
  return (
    <View style={styles.safety} accessibilityLabel={`Safety: ${safetyLabel[level]}`}>
      <View style={[styles.dot, { backgroundColor: color.safety[level] }]} />
      <Text variant="caption" tone="secondary">
        {safetyLabel[level]}
      </Text>
    </View>
  );
}

export function Pill({ label, tone = 'alert' }: { label: string; tone?: 'alert' | 'quiet' }) {
  const alert = tone === 'alert';
  return (
    <View style={[styles.pill, alert ? styles.pillAlert : styles.pillQuiet]}>
      <Text variant="label" style={{ color: alert ? color.alert.text : color.text.secondary }}>
        {label}
      </Text>
    </View>
  );
}

export function PnlText({ value, compact, ...rest }: AppTextProps & { value: number; compact?: boolean }) {
  return (
    <Text tone={value > 0 ? 'up' : value < 0 ? 'down' : 'secondary'} {...rest}>
      {formatSignedUsd(value, compact)}
    </Text>
  );
}

// Token logo when CoinGecko has one, the symbol's first letters otherwise.
export function TokenBadge({ symbol, size = 36, imageUrl }: { symbol: string; size?: number; imageUrl?: string | null }) {
  const [broken, setBroken] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  // Letters sit under the logo, so a slow or blank image never leaves an empty circle.
  return (
    <View style={[styles.token, round]}>
      <Text variant="label" tone="secondary" style={{ fontSize: Math.max(9, size * 0.28) }}>
        {symbol.replace(/^\$/, '').slice(0, 3).toUpperCase()}
      </Text>
      {imageUrl && !broken ? <Image source={{ uri: imageUrl }} style={[StyleSheet.absoluteFill, round]} contentFit="cover" transition={150} cachePolicy="memory-disk" recyclingKey={imageUrl} onError={() => setBroken(true)} accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safety: { flexDirection: 'row', alignItems: 'center', gap: space[1] + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pill: { borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: 3 },
  pillAlert: { backgroundColor: color.alert.bg },
  pillQuiet: { borderWidth: 1, borderColor: color.border.strong, borderRadius: radius.pill },
  token: { backgroundColor: color.bg.raised, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
});
