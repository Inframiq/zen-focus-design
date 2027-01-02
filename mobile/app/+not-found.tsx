import { Redirect } from "expo-router";

/** A link to a screen that doesn't exist opens Home, not Expo's developer page. */
export default function NotFound() {
  return <Redirect href="/(tabs)" />;
}
