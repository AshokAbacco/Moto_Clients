// Pick photos from the gallery or camera, and show them with a remove button.
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../hooks/useTheme";
import { PrimaryButton } from "../../partsOrders/ui";
import { VehiclePhoto } from "../ui";

const MAX_SIZE = 8 * 1024 * 1024; // the server's limit for one photo
const options = {
  mediaTypes: ["images"],
  quality: 0.5,
  // iPhone photos (HEIC) are converted to JPG
  preferredAssetRepresentationMode:
    ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

const usable = (result) => {
  if (result.canceled) return [];
  const photos = result.assets || [];
  const ok = photos.filter((p) => !(p.fileSize > MAX_SIZE));
  if (ok.length < photos.length)
    Toast.show({ type: "error", text1: "Photos must be under 8 MB" });
  return ok;
};

async function fromCamera() {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) {
    Alert.alert(
      "Allow the camera",
      "Turn on camera access in Settings to take a photo.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ],
    );
    return [];
  }
  return usable(await ImagePicker.launchCameraAsync(options));
}

const fromGallery = async (limit) =>
  usable(
    await ImagePicker.launchImageLibraryAsync({
      ...options,
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
    }),
  );

/** photos: links (already saved) or picked photos. max = how many are allowed */
export function PhotoPicker({ photos, onChange, max = 1, error, showCover }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const left = max - photos.length;

  const add = (pick) => async () => {
    try {
      const picked = await pick(left);
      if (picked.length) onChange([...photos, ...picked].slice(0, max));
    } catch {
      Toast.show({ type: "error", text1: "Could not open that photo" });
    }
  };

  return (
    <View style={{ gap: 10 }}>
      {photos.length > 0 && (
        <View style={styles.grid}>
          {photos.map((p, i) => {
            const uri = typeof p === "string" ? p : p.uri;
            return (
              <View key={`${i}-${uri}`}>
                <VehiclePhoto uri={uri} style={styles.photo} />
                {showCover && i === 0 && (
                  <Text style={styles.cover}>Main photo</Text>
                )}
                <Pressable
                  onPress={() => onChange(photos.filter((_, n) => n !== i))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                  style={[styles.remove, { backgroundColor: c.danger }]}
                >
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
      {left > 0 && (
        <View style={styles.row}>
          <PrimaryButton
            title="Camera"
            icon="camera-outline"
            variant="outline"
            style={{ flex: 1 }}
            onPress={add(fromCamera)}
          />
          <PrimaryButton
            title="Gallery"
            icon="images-outline"
            variant="outline"
            style={{ flex: 1 }}
            onPress={add(fromGallery)}
          />
        </View>
      )}
      {!!error && (
        <Text style={[styles.error, { color: c.danger }]}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  photo: { width: 104, height: 78, borderRadius: 10 },
  cover: {
    position: "absolute",
    left: 4,
    bottom: 4,
    backgroundColor: "rgba(0,0,0,0.7)",
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  remove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", gap: 10 },
  error: { fontSize: 12 },
});
