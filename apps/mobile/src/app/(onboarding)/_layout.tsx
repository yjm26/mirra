import { Stack } from 'expo-router';
import { color } from '@/shared/theme';

export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'fade_from_bottom', contentStyle: { backgroundColor: color.bg.base } }} />;
}
