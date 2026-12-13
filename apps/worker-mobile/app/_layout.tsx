import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ROZORA_COLORS } from '@rozora/constants';
import {
  getConnectivityState,
  subscribeToConnectivity,
  type ConnectivityState,
} from '../src/lib/connectivity';

function OfflineBanner() {
  const [connectivity, setConnectivity] = useState<ConnectivityState>({ kind: 'unknown' });

  useEffect(() => {
    let active = true;
    void getConnectivityState().then((initial) => {
      if (active) setConnectivity(initial);
    });
    const unsubscribe = subscribeToConnectivity((next) => {
      if (active) setConnectivity(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (connectivity.kind !== 'offline') return null;

  return (
    <View
      accessibilityLabel="You are offline. Showing last loaded data."
      style={{
        backgroundColor: ROZORA_COLORS.warning,
        paddingHorizontal: 16,
        paddingVertical: 10,
      }}
    >
      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14, textAlign: 'center' }}>
        You&apos;re offline — showing last loaded data. Changes need a connection.
      </Text>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <OfflineBanner />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: ROZORA_COLORS.primary },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: ROZORA_COLORS.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
