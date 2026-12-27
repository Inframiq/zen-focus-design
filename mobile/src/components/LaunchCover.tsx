import { Image, StyleSheet, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

/** Looks like Android's own splash screen (the icon is cut to a circle), so one runs into the other. */
export default function LaunchCover() {
  return (
    <Animated.View exiting={FadeOut.duration(200)} style={styles.cover}>
      <View style={styles.circle}>
        <Image source={require("../../assets/splash.png")} style={styles.image} fadeDuration={0} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6F6F6",
  },
  circle: { width: 192, height: 192, borderRadius: 96, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  image: { width: 288, height: 288 },
});
