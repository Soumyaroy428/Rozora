import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOBILE_TOUCH_TARGET_DP, ROZORA_COLORS } from '../../src/theme';

function TabBadgeIcon({ label, focused }: { label: string; focused: boolean }) {
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? ROZORA_COLORS.primaryLight : 'transparent',
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '800',
          color: focused ? ROZORA_COLORS.primary : ROZORA_COLORS.textMuted,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function WorkerTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: ROZORA_COLORS.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: ROZORA_COLORS.primary,
        tabBarInactiveTintColor: ROZORA_COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: ROZORA_COLORS.surface,
          borderTopColor: ROZORA_COLORS.border,
          borderTopWidth: 1,
          height: 54 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarItemStyle: {
          minHeight: MOBILE_TOUCH_TARGET_DP,
          minWidth: MOBILE_TOUCH_TARGET_DP,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Rozora Worker',
          tabBarLabel: 'Shifts',
          tabBarAccessibilityLabel: 'Shifts tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="S" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="my-shifts"
        options={{
          title: 'My Shifts',
          tabBarLabel: 'My Shifts',
          tabBarAccessibilityLabel: 'My shifts tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="M" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: 'Attendance Check-In',
          tabBarLabel: 'Attendance',
          tabBarAccessibilityLabel: 'Attendance tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="A" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="attendance-history"
        options={{
          title: 'Attendance History',
          tabBarLabel: 'History',
          tabBarAccessibilityLabel: 'Attendance history tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="H" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Earnings & Payouts',
          tabBarLabel: 'Earnings',
          tabBarAccessibilityLabel: 'Earnings tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="₹" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          tabBarLabel: 'Notifications',
          tabBarAccessibilityLabel: 'Notifications tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="N" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'My Profile',
          tabBarLabel: 'Profile',
          tabBarAccessibilityLabel: 'Profile tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="P" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="shifts/[id]"
        options={{
          title: 'Shift Details',
          tabBarLabel: 'Details',
          tabBarAccessibilityLabel: 'Shift details',
          href: null,
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="D" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="kyc"
        options={{
          title: 'KYC Verification',
          tabBarLabel: 'KYC',
          tabBarAccessibilityLabel: 'KYC tab',
          tabBarIcon: ({ focused }) => <TabBadgeIcon label="K" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
