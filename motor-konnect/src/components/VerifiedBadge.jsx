// "VERIFIED" / "UNVERIFIED" garage tag, using the Motor Konnect badge artwork.
import { Image, StyleSheet } from "react-native";

const VERIFIED = require("../../assets/images/badges/verified.png");
const UNVERIFIED = require("../../assets/images/badges/unverified.png");

export default function VerifiedBadge({ verified, height = 20, style }) {
  return (
    <Image
      source={verified ? VERIFIED : UNVERIFIED}
      style={[styles.badge, { height, width: height * 3 }, style]}
      resizeMode="contain"
      accessibilityLabel={verified ? "Verified garage" : "Unverified garage"}
    />
  );
}

const styles = StyleSheet.create({ badge: {} });
