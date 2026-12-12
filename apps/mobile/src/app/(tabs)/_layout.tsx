import { Tabs } from 'expo-router';
import { TabBar } from '@/shared/ui';
import { color } from '@/shared/theme';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: color.bg.base } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="leaderboard" />
      <Tabs.Screen name="following" />
      <Tabs.Screen name="tracker" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="discover" options={{ href: null }} />
      <Tabs.Screen name="report" options={{ href: null }} />
    </Tabs>
  );
}
