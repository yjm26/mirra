import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { TriangleAlert } from 'lucide-react-native';
import { AppProviders } from '@/providers/AppProviders';
import { useSessionHydrated } from '@/features/session';
import { CopyTradeSheet } from '@/features/copy-trade';
import { ShareCardSheet, TradeDetailSheet, TradeSheet } from '@/features/token';
import { PushRegistrar } from '@/features/alerts';
import { LoadingScreen, OfflineBanner, StateView, Toaster } from '@/shared/ui';
import { color, fontAssets, scheme } from '@/shared/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 250, fade: true });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const hydrated = useSessionHydrated();
  const ready = (fontsLoaded || !!fontError) && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return (
    <AppProviders>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      {ready ? (
        <View style={{ flex: 1, backgroundColor: color.bg.base }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: color.bg.base },
              animation: 'fade_from_bottom',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
          </Stack>
          <CopyTradeSheet />
          <TradeSheet />
          <TradeDetailSheet />
          <ShareCardSheet />
          <Toaster />
          <PushRegistrar />
          <OfflineBanner />
        </View>
      ) : (
        <LoadingScreen />
      )}
    </AppProviders>
  );
}

// App-level crash screen: never a white screen.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg.base, justifyContent: 'center' }}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <StateView
        icon={<TriangleAlert color={color.text.secondary} size={28} strokeWidth={1.5} />}
        title="Mirra hit a snag"
        body="Your funds are safe."
        action={{ label: 'Reload', onPress: retry }}
      />
    </View>
  );
}
