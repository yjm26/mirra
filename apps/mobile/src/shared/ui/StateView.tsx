import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { CloudOff, SearchX, TriangleAlert, Timer, Inbox } from 'lucide-react-native';
import { color, motion, space } from '../theme';
import { errorCopy, isApiError, type ApiErrorKind } from '../lib/errors';
import { Button } from './Button';
import { Text } from './Text';

type Props = {
  icon?: React.ReactNode;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
};

// One layout for empty, error, not-found and permission states.
export function StateView({ icon, title, body, action, secondary }: Props) {
  return (
    <Animated.View entering={motion.fadeIn} style={styles.wrap} accessibilityRole="summary">
      {icon ? <View style={styles.icon}>{icon}</View> : null}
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

const iconFor: Record<ApiErrorKind, React.ComponentType<{ color: string; size: number; strokeWidth: number }>> = {
  offline: CloudOff,
  not_found: SearchX,
  rate_limited: Timer,
  server: TriangleAlert,
  invalid_data: TriangleAlert,
  unknown: TriangleAlert,
};

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const kind: ApiErrorKind = isApiError(error) ? error.kind : 'unknown';
  const Icon = iconFor[kind];
  const copy = errorCopy[kind];
  return (
    <StateView
      icon={<Icon color={color.text.secondary} size={28} strokeWidth={1.5} />}
      title={copy.title}
      body={copy.body}
      action={onRetry && kind !== 'not_found' ? { label: 'Try again', onPress: onRetry } : undefined}
    />
  );
}

export function EmptyState(props: Omit<Props, 'icon'> & { icon?: React.ReactNode }) {
  return <StateView icon={props.icon ?? <Inbox color={color.text.secondary} size={28} strokeWidth={1.5} />} {...props} />;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[8], paddingVertical: space[12], gap: space[2] },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[3],
  },
  body: { maxWidth: 300 },
  btn: { marginTop: space[4], minWidth: 160 },
});
