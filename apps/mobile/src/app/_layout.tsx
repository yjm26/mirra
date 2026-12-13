import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { AppProviders } from '@/providers/AppProviders';
import { Presence, useSessionHydrated, WalletPromptOverlay } from '@/features/session';
import { CoinSheet, ShareCardSheet, TradeDetailSheet, TradeSheet } from '@/features/token';
import { AlertCards, PushRegistrar } from '@/features/alerts';
import { LoadingScreen, OfflineBanner, StateView, Toaster } from '@/shared/ui';
import { ClipboardBanner } from '@/shared/ui/ClipboardBanner';
import { ShareHandler } from '@/shared/ui/ShareHandler';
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
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
          </Stack>
          <CoinSheet />
          <TradeSheet />
          <TradeDetailSheet />
          <ShareCardSheet />
          <Toaster>
            <AlertCards />
          </Toaster>
          <ClipboardBanner />
          <ShareHandler />
          <PushRegistrar />
          <Presence />
          <OfflineBanner />
          <WalletPromptOverlay />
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
        icon="warning"
        title="Mirra hit a snag"
        body="Your funds are safe."
        action={{ label: 'Reload', onPress: retry }}
      />
    </View>
  );
}
