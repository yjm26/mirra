import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { Button, Text } from '@/shared/ui';
import { color, fontFamily, motion, radius, space, screenTop } from '@/shared/theme';
import { StepHeader } from './StepHeader';

const RULE = /^[a-z0-9_]{3,15}$/;
// Stub until the server owns usernames.
const TAKEN = new Set(['mirra', 'whale', 'ansem', 'admin', 'solana']);

type Check = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

export function UsernameScreen() {
  const insets = useSafeAreaInsets();
  const setUsername = useSession((s) => s.setUsername);
  const [name, setName] = useState('');
  const [check, setCheck] = useState<Check>('idle');

  useEffect(() => {
    if (!name) return setCheck('idle');
    if (!RULE.test(name)) return setCheck('invalid');
    setCheck('checking');
    const t = setTimeout(() => setCheck(TAKEN.has(name) ? 'taken' : 'available'), 400);
    return () => clearTimeout(t);
  }, [name]);

  const next = () => {
    setUsername(name);
    router.push('/traders');
  };

  return (
    <KeyboardAvoidingView
      // Android draws edge to edge, so the window no longer resizes for the keyboard.
      behavior="padding"
      style={[styles.screen, { paddingTop: insets.top + screenTop, paddingBottom: insets.bottom + space[6] }]}
    >
      <StepHeader />
      <Animated.View entering={motion.enterUp()} style={styles.head}>
        <Text variant="title" align="center">
          Pick a username
        </Text>
        <Text tone="secondary" align="center">
          Shown on your profile.
        </Text>
      </Animated.View>

      <Animated.View entering={motion.enterUp(1)} style={[styles.field, check === 'taken' || check === 'invalid' ? styles.fieldBad : null]}>
        <Text style={styles.at}>@</Text>
        <TextInput
          value={name}
          onChangeText={(t) => setName(t.toLowerCase().replace(/\s/g, ''))}
          placeholder="username"
          placeholderTextColor={color.text.disabled}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          maxLength={15}
          returnKeyType="next"
          onSubmitEditing={() => check === 'available' && next()}
          accessibilityLabel="Username"
          style={styles.input}
        />
        <View style={styles.status}>
          {check === 'checking' ? <ActivityIndicator size="small" color={color.text.muted} /> : null}
          {check === 'available' ? <Check size={18} color={color.pnl.up} strokeWidth={2} /> : null}
          {check === 'taken' ? <X size={18} color={color.pnl.down} strokeWidth={2} /> : null}
        </View>
      </Animated.View>
      <Text variant="caption" tone={check === 'taken' || check === 'invalid' ? 'down' : check === 'available' ? 'up' : 'muted'} style={styles.hint} accessibilityLiveRegion="polite">
        {check === 'taken'
          ? `@${name} is taken`
          : check === 'invalid'
            ? '3–15 letters, numbers or _'
            : check === 'available'
              ? `@${name} is yours`
              : '3–15 letters, numbers or _'}
      </Text>

      <View style={{ flex: 1 }} />
      <Button label="Continue" full disabled={check !== 'available'} onPress={next} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base, paddingHorizontal: space[6] },
  head: { gap: space[2], marginTop: space[8], marginBottom: space[8] },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    paddingHorizontal: space[4],
  },
  fieldBad: { borderColor: color.pnl.down },
  at: { fontFamily: fontFamily.regular, fontSize: 18, color: color.text.muted, marginRight: space[1] },
  input: { flex: 1, height: '100%', fontFamily: fontFamily.regular, fontSize: 18, color: color.text.primary, outlineStyle: 'none' } as object,
  status: { width: 24, alignItems: 'center' },
  hint: { marginTop: space[2], marginLeft: space[1] },
});
