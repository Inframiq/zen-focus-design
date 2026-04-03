import React, { useRef, useEffect } from "react";
import { Tabs } from "expo-router";
import { View, Text, TouchableOpacity, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

const PRIMARY = "#221B6B";
const MUTED_FG = "#6D6B80";
const BG = "#F8F6F3";
const BORDER = "#E3DAD0";

const VISIBLE_TABS = [
  { name: "index",    label: "Home",     icon: "home" },
  { name: "focus",    label: "Focus",    icon: "crosshair" },
  { name: "coach",    label: "AI Monk",  icon: "feather" },
  { name: "progress", label: "Progress", icon: "bar-chart-2" },
  { name: "profile",  label: "Profile",  icon: "user" },
] as const;

function AnimatedTabItem({
  focused,
  label,
  icon,
  onPress,
}: {
  focused: boolean;
  label: string;
  icon: string;
  onPress: () => void;
}) {
  const translateY = useRef(new Animated.Value(focused ? -10 : 0)).current;

  useEffect(() => {
    Animated.spring(translateY, {
      toValue: focused ? -10 : 0,
      useNativeDriver: true,
      tension: 400,
      friction: 30,
    }).start();
  }, [focused]);

  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flex: 1, alignItems: "center" }}
      activeOpacity={0.7}
    >
      <Animated.View
        style={{
          alignItems: "center",
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: 6,
          borderTopLeftRadius: 12,
          borderTopRightRadius: 12,
          borderTopWidth: focused ? 1.5 : 0,
          borderLeftWidth: focused ? 1.5 : 0,
          borderRightWidth: focused ? 1.5 : 0,
          borderColor: "rgba(34,27,107,0.6)",
          backgroundColor: focused ? "rgba(34,27,107,0.11)" : "transparent",
          transform: [{ translateY }],
          shadowColor: focused ? PRIMARY : "transparent",
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: focused ? 0.22 : 0,
          shadowRadius: 8,
          elevation: focused ? 6 : 0,
        }}
      >
        <Feather
          name={icon as any}
          size={20}
          color={focused ? PRIMARY : MUTED_FG}
          style={{ marginBottom: 3 }}
        />
        <Text
          style={{
            fontFamily: "DMSans_500Medium",
            fontSize: 10,
            color: focused ? PRIMARY : MUTED_FG,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const visibleNames = VISIBLE_TABS.map((t) => t.name as string);
  const visibleRoutes = state.routes.filter((r) => visibleNames.includes(r.name));

  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: BG,
        borderTopWidth: 1,
        borderTopColor: BORDER,
        paddingBottom: insets.bottom + 4,
        paddingTop: 6,
        paddingHorizontal: 4,
        shadowColor: PRIMARY,
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 10,
      }}
    >
      {visibleRoutes.map((route) => {
        const tabDef = VISIBLE_TABS.find((t) => t.name === route.name)!;
        const focused = state.routes[state.index]?.name === route.name;
        return (
          <AnimatedTabItem
            key={route.name}
            focused={focused}
            label={tabDef.label}
            icon={tabDef.icon}
            onPress={() => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }}
          />
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="focus" />
      <Tabs.Screen name="coach" />
      <Tabs.Screen name="habits" options={{ href: null }} />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
