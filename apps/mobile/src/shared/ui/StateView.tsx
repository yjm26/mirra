import { Image, StyleSheet, type ImageSourcePropType } from 'react-native';
import Animated from 'react-native-reanimated';
import { motion, space } from '../theme';
import { errorCopy, isApiError, type ApiErrorKind } from '../lib/errors';
import { Button } from './Button';
import { Text } from './Text';

// 3D state icons, rendered in Blender in the nav icon style (brand/lab/state_icons.py).
const STATE_ICONS = {
  wallet: require('../../../assets/icons/state/wallet.png'),
  notfound: require('../../../assets/icons/state/notfound.png'),
  inbox: require('../../../assets/icons/state/inbox.png'),
  offline: require('../../../assets/icons/state/offline.png'),
  warning: require('../../../assets/icons/state/warning.png'),
  clock: require('../../../assets/icons/state/clock.png'),
  doc: require('../../../assets/icons/state/doc.png'),
  users: require('../../../assets/icons/state/users.png'),
  star: require('../../../assets/icons/state/star.png'),
  bell: require('../../../assets/icons/state/bell.png'),
} satisfies Record<string, ImageSourcePropType>;
export type StateIconName = keyof typeof STATE_ICONS;

type Props = {
  icon?: StateIconName;
  /** Fill the screen and center vertically. */
  fill?: boolean;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
};

// One layout for empty, error, not-found and permission states.
export function StateView({ icon, fill, title, body, action, secondary }: Props) {
  return (
    <Animated.View entering={motion.fadeIn} style={[styles.wrap, fill && styles.fill]} accessibilityRole="summary">
      {icon ? <Image source={STATE_ICONS[icon]} style={styles.icon} /> : null}
      <Text variant="heading" align="center">
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="secondary" align="center" style={styles.body}>
          {body}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={styles.btn} /> : null}
      {secondary ? <Button label={secondary.label} variant="ghost" onPress={secondary.onPress} /> : null}
    </Animated.View>
  );
}

const iconFor: Record<ApiErrorKind, StateIconName> = {
  offline: 'offline',
  not_found: 'notfound',
  rate_limited: 'clock',
  server: 'warning',
  invalid_data: 'warning',
  unknown: 'warning',
};

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const kind: ApiErrorKind = isApiError(error) ? error.kind : 'unknown';
  const copy = errorCopy[kind];
  return (
    <StateView
      icon={iconFor[kind]}
      title={copy.title}
      body={copy.body}
      action={onRetry && kind !== 'not_found' ? { label: 'Try again', onPress: onRetry } : undefined}
    />
  );
}

export function EmptyState(props: Props) {
  return <StateView {...props} icon={props.icon ?? 'inbox'} />;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[8], paddingVertical: space[12], gap: space[2] },
  fill: { flex: 1, paddingBottom: space[12] },
  icon: { width: 72, height: 72, marginBottom: space[2] },
  body: { maxWidth: 300 },
  btn: { marginTop: space[4], minWidth: 160 },
});
