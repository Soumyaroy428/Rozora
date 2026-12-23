import { Tabs, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOBILE_TOUCH_TARGET_DP, ROZORA_COLORS } from '../../src/theme';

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
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#A8AECB',
        tabBarShowLabel: true,
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: bottomInset + 8,
          height: 58,
          borderRadius: 30,
          backgroundColor: '#24254B',
          borderTopWidth: 1,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.18)',
          borderTopColor: 'rgba(255,255,255,0.18)',
          paddingBottom: 0,
          paddingTop: 0,
          paddingHorizontal: 8,
          elevation: 8,
        },
        tabBarItemStyle: {
          minHeight: MOBILE_TOUCH_TARGET_DP,
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 0,
        },
        tabBarLabelStyle: {
          fontSize: 13,
          fontWeight: '700',
          marginTop: 0,
          marginBottom: 0,
        },
        tabBarIconStyle: {
          display: 'none',
        },
        sceneStyle: {
          paddingBottom: bottomInset + 76,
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
        }}
      />
      <Tabs.Screen
        name="my-shifts"
        options={{
          title: 'My Shifts',
          tabBarLabel: 'My Shifts',
          tabBarAccessibilityLabel: 'My shifts tab',
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: 'Attendance Check-In',
          href: null,
        }}
      />
      <Tabs.Screen
        name="attendance-history"
        options={{
          title: 'Attendance History',
          tabBarLabel: 'History',
          tabBarAccessibilityLabel: 'Attendance history tab',
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Earnings & Payouts',
          href: null,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'My Profile',
          tabBarLabel: 'Profile',
          tabBarAccessibilityLabel: 'Profile tab',
        }}
      />
      <Tabs.Screen
        name="shifts/[id]"
        options={{
          title: 'Shift Details',
          href: null,
        }}
      />
      <Tabs.Screen
        name="kyc"
        options={{
          title: 'KYC Verification',
          href: null,
        }}
      />
    </Tabs>
  );
}
