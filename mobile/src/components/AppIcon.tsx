import { Image, Text } from "react-native";
import { useSocialApps } from "@/hooks/use-social-apps";
import { appEmoji } from "@/lib/app-names";

/** An app's own icon from this phone, or an emoji where there is none. */
export default function AppIcon({ id, size }: { id: string; size: number }) {
  const icon = useSocialApps()?.find((app) => app.id === id)?.icon;
  if (!icon) return <Text style={{ fontSize: size * 0.75 }}>{appEmoji(id)}</Text>;
  return <Image source={{ uri: icon }} style={{ width: size, height: size, borderRadius: size * 0.24 }} fadeDuration={0} />;
}
