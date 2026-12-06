import { Stack } from 'expo-router';
import { ROZORA_COLORS } from '@rozora/constants';

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: ROZORA_COLORS.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: ROZORA_COLORS.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Rozora Worker' }} />
      <Stack.Screen name="kyc" options={{ title: 'KYC Verification' }} />
      <Stack.Screen name="attendance" options={{ title: 'Attendance Check-In' }} />
      <Stack.Screen name="earnings" options={{ title: 'Earnings & Payouts' }} />
    </Stack>
  );
}
