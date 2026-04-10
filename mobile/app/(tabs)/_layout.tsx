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
  const scale = useRef(new Animated.Value(focused ? 1 : 0.95)).current;
  const bgOpacity = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: focused ? 1 : 0.95,
        useNativeDriver: true,
        tension: 300,
        friction: 20,
      }),
      Animated.timing(bgOpacity, {
        toValue: focused ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [focused]);

  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 4 }}
      activeOpacity={0.7}
    >
      <Animated.View
        style={{
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 14,
          paddingVertical: 6,
          borderRadius: 14,
          transform: [{ scale }],
        }}
      >
        {/* Pill background */}
        <Animated.View
          style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            borderRadius: 14,
            backgroundColor: PRIMARY,
            opacity: bgOpacity,
          }}
        />
        <Feather
          name={icon as any}
          size={18}
          color={focused ? "#FFFFFF" : MUTED_FG}
          style={{ marginBottom: 2 }}
        />
        <Text
          style={{
            fontFamily: "DMSans_600SemiBold",
            fontSize: 9,
            color: focused ? "#FFFFFF" : MUTED_FG,
            letterSpacing: 0.3,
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
