// Service photo with the Motor Konnect logo as the fallback when a service has no
// photo, or its photo fails to load.
import { useEffect, useState } from "react";
import { Image, View, StyleSheet } from "react-native";

export const DEFAULT_SERVICE_IMAGE = require("../../assets/images/service-default.png");

export default function ServiceImage({ uri, style, resizeMode = "cover" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);

  const useDefault = !uri || failed;
  if (useDefault) {
    return (
      <View style={[style, styles.defaultWrap]}>
        <Image source={DEFAULT_SERVICE_IMAGE} style={styles.defaultImg} resizeMode="contain" />
      </View>
    );
  }
  return (
    <Image source={{ uri }} style={style} resizeMode={resizeMode} onError={() => setFailed(true)} />
  );
}

const styles = StyleSheet.create({
  defaultWrap: { backgroundColor: "#F2F4F8", alignItems: "center", justifyContent: "center" },
  defaultImg: { width: "80%", height: "80%" },
});
