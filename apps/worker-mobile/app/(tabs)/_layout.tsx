import { Tabs, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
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

function HeaderDocumentsButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/manage-profile')}
      accessibilityRole="button"
      accessibilityLabel="Open Manage Profile and Document Verification menu"
      style={({ pressed }) => ({
        marginRight: 14,
        minWidth: MOBILE_TOUCH_TARGET_DP,
        minHeight: MOBILE_TOUCH_TARGET_DP,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.65 : 1,
      })}
    >
      {/* Crisp outline ID-card icon (person on left + two detail lines on right) */}
      <View
        style={{
          width: 28,
          height: 20,
          borderRadius: 4,
          borderWidth: 2,
          borderColor: '#FFFFFF',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 4,
        }}
      >
        <View style={{ alignItems: 'center', gap: 1.5 }}>
          <View
            style={{
              width: 5,
              height: 5,
              borderRadius: 2.5,
              backgroundColor: '#FFFFFF',
            }}
          />
          <View
            style={{
              width: 9,
              height: 3.5,
              borderTopLeftRadius: 3,
              borderTopRightRadius: 3,
              backgroundColor: '#FFFFFF',
            }}
          />
        </View>
        <View style={{ gap: 3 }}>
          <View
            style={{
              width: 7,
              height: 2,
              borderRadius: 1,
              backgroundColor: '#FFFFFF',
            }}
          />
          <View
            style={{
              width: 7,
              height: 2,
              borderRadius: 1,
              backgroundColor: '#FFFFFF',
            }}
          />
        </View>
      </View>
    </Pressable>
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
          headerRight: () => <HeaderDocumentsButton />,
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
