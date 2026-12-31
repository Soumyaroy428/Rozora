import { Tabs, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOBILE_TOUCH_TARGET_DP, ROZORA_COLORS } from '../../src/theme';

const VISIBLE_TABS = new Set(['index', 'my-shifts', 'attendance-history', 'profile']);

const TAB_LABELS: Record<string, string> = {
  index: 'Shifts',
  'my-shifts': 'My Shifts',
  'attendance-history': 'History',
  profile: 'Profile',
};

function NavIcon({ routeName, color }: { routeName: string; color: string }) {
  if (routeName === 'index') {
    // Briefcase outline icon for Shifts
    return (
      <View style={{ width: 20, height: 18, alignItems: 'center', justifyContent: 'flex-end' }}>
        <View
          style={{
            width: 8,
            height: 4,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
            borderWidth: 1.8,
            borderBottomWidth: 0,
            borderColor: color,
            marginBottom: -1,
          }}
        />
        <View
          style={{
            width: 18,
            height: 12,
            borderRadius: 3,
            borderWidth: 1.8,
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ width: 14, height: 1.5, backgroundColor: color, borderRadius: 1 }} />
        </View>
      </View>
    );
  }

  if (routeName === 'my-shifts') {
    // Calendar outline icon for My Shifts
    return (
      <View style={{ width: 18, height: 18, alignItems: 'center', justifyContent: 'flex-end' }}>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: -1.5 }}>
          <View style={{ width: 2, height: 4, borderRadius: 1, backgroundColor: color }} />
          <View style={{ width: 2, height: 4, borderRadius: 1, backgroundColor: color }} />
        </View>
        <View
          style={{
            width: 17,
            height: 14,
            borderRadius: 3,
            borderWidth: 1.8,
            borderColor: color,
            alignItems: 'center',
          }}
        >
          <View style={{ width: '100%', height: 1.8, backgroundColor: color, marginTop: 3.5 }} />
        </View>
      </View>
    );
  }

  if (routeName === 'attendance-history') {
    // Clock outline icon for History
    return (
      <View
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          borderWidth: 1.8,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: 3.5,
            left: 7.2,
            width: 1.8,
            height: 5,
            borderRadius: 1,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: 7.2,
            left: 7.2,
            width: 4.5,
            height: 1.8,
            borderRadius: 1,
            backgroundColor: color,
          }}
        />
      </View>
    );
  }

  // Person silhouette icon for Profile
  return (
    <View style={{ width: 18, height: 18, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 3.5,
          borderWidth: 1.8,
          borderColor: color,
        }}
      />
      <View
        style={{
          width: 13,
          height: 6,
          borderTopLeftRadius: 6,
          borderTopRightRadius: 6,
          borderWidth: 1.8,
          borderBottomWidth: 0,
          borderColor: color,
        }}
      />
    </View>
  );
}

interface FloatingPillTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  navigation: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented: boolean;
    };
    navigate: (name: string) => void;
  };
}

function FloatingPillTabBar({ state, navigation }: FloatingPillTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 10) + 8;
  const activeRouteKey = state.routes[state.index]?.key;
  const visibleRoutes = state.routes.filter((route) => VISIBLE_TABS.has(route.name));

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: bottomOffset,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-evenly',
          width: '92%',
          maxWidth: 420,
          height: 64,
          borderRadius: 32,
          paddingHorizontal: 8,
          backgroundColor: '#24254B',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.18)',
          elevation: 8,
        }}
      >
        {visibleRoutes.map((route) => {
          const isFocused = route.key === activeRouteKey;
          const color = isFocused ? '#FFFFFF' : '#A8AECB';
          const label = TAB_LABELS[route.name] ?? route.name;

          return (
            <Pressable
              key={route.key}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              accessibilityRole="tab"
              accessibilityLabel={`${label} tab`}
              accessibilityState={{ selected: isFocused }}
              style={{
                flex: 1,
                height: 48,
                marginHorizontal: 2,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                backgroundColor: isFocused ? 'rgba(255,255,255,0.14)' : 'transparent',
              }}
            >
              <NavIcon routeName={route.name} color={color} />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11,
                  fontWeight: isFocused ? '700' : '600',
                  color,
                  textAlign: 'center',
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function HeaderRightActions() {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 8, gap: 2 }}>
      <Pressable
        onPress={() => router.push('/(tabs)/notifications')}
        accessibilityRole="button"
        accessibilityLabel="Open Notifications"
        style={({ pressed }) => ({
          minWidth: MOBILE_TOUCH_TARGET_DP,
          minHeight: MOBILE_TOUCH_TARGET_DP,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.65 : 1,
        })}
      >
        {/* Crisp outline bell icon */}
        <View style={{ width: 20, height: 22, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: 14,
              height: 13,
              borderTopLeftRadius: 7,
              borderTopRightRadius: 7,
              borderWidth: 2,
              borderBottomWidth: 0,
              borderColor: '#FFFFFF',
            }}
          />
          <View
            style={{
              width: 18,
              height: 2,
              borderRadius: 1,
              backgroundColor: '#FFFFFF',
            }}
          />
          <View
            style={{
              width: 5,
              height: 2.5,
              marginTop: 1.5,
              borderBottomLeftRadius: 3,
              borderBottomRightRadius: 3,
              backgroundColor: '#FFFFFF',
            }}
          />
        </View>
      </Pressable>

      <Pressable
        onPress={() => router.push('/manage-profile')}
        accessibilityRole="button"
        accessibilityLabel="Open Manage Profile and Document Verification menu"
        style={({ pressed }) => ({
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
    </View>
  );
}

export default function WorkerTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10) + 84;

  return (
    <Tabs
      tabBar={(props) => <FloatingPillTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: ROZORA_COLORS.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        sceneStyle: {
          paddingBottom: bottomPadding,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Rozora Student',
          tabBarLabel: 'Shifts',
          headerRight: () => <HeaderRightActions />,
        }}
      />
      <Tabs.Screen
        name="my-shifts"
        options={{
          title: 'My Shifts',
          tabBarLabel: 'My Shifts',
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
