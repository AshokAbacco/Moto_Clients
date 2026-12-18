// Full-screen splash picture shown while the app starts.
// The native splash (Android 12+ can only show a small icon) is a plain #F7F8FD screen; it stays
// until this picture has loaded, so the hand-over has no white flash. The picture stays until
// the app is ready (and at least MIN_MS), then fades out.
import { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";

SplashScreen.preventAutoHideAsync().catch(() => {});

const MIN_MS = 1200; // long enough to see it, short enough not to annoy
const MAX_MS = 8000; // never block the app, even if start-up hangs

export default function SplashOverlay({ ready }) {
  const [shownAt] = useState(() => Date.now());
  const [gone, setGone] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const fading = useRef(false);

  const hideNative = () => SplashScreen.hideAsync().catch(() => {});

  useEffect(() => {
    const fade = () => {
      if (fading.current) return;
      fading.current = true;
      hideNative();
      Animated.timing(opacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start(() => setGone(true));
    };
    const max = setTimeout(fade, MAX_MS);
    let min;
    if (ready) min = setTimeout(fade, Math.max(0, MIN_MS - (Date.now() - shownAt)));
    return () => {
      clearTimeout(max);
      clearTimeout(min);
    };
  }, [ready, shownAt, opacity]);

  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity }]}>
      <Image
        source={require("../../assets/images/splash-full.jpg")}
        style={styles.image}
        resizeMode="cover"
        onLoadEnd={hideNative}
        onError={hideNative}
        fadeDuration={0}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#F7F8FD",
    zIndex: 1000,
    elevation: 1000,
  },
  image: { width: "100%", height: "100%" },
});
