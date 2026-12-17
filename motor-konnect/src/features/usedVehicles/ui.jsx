// Small shared UI for the used-vehicle screens.
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import ScreenHeader from "../../components/common/ScreenHeader";
import { useTheme } from "../../hooks/useTheme";
import { useAuth } from "../../providers/AuthProvider";
import { useLoginSheet } from "../../providers/LoginSheetProvider";
import { apiErrorMessage } from "../../services/apiClient";
import { formatPrice } from "../gostore/utils/price";
import { OptionRow, PrimaryButton } from "../partsOrders/ui";

export const toastError = (err) =>
  Toast.show({ type: "error", text1: apiErrorMessage(err) });

export const kmText = (km) =>
  km || km === 0 ? `${Number(km).toLocaleString("en-IN")} km` : null;

export const placeText = (v) => [v.city, v.state].filter(Boolean).join(", ");

export const dateText = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

/** tab = a bottom-tab screen: no back button, and the tab bar covers the bottom inset */
export function Screen({ title, subtitle, right, tab, children }) {
  const { theme } = useTheme();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      edges={tab ? ["left", "right"] : ["left", "right", "bottom"]}
    >
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        right={right}
        showBack={!tab}
      />
      {children}
    </SafeAreaView>
  );
}

export function VehiclePhoto({ uri, style, contentFit = "cover" }) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (!uri)
    return (
      <View
        style={[style, styles.noPhoto, { backgroundColor: c.inputBackground }]}
      >
        <Ionicons name="car-sport-outline" size={34} color={c.textMuted} />
      </View>
    );
  return (
    <Image
      source={{ uri }}
      style={[style, { backgroundColor: c.inputBackground }]}
      contentFit={contentFit}
      transition={150}
    />
  );
}

/** Verified = checked by the VehicleHub team. Sold / off sale wins over both. */
export function VehicleTag({ vehicle }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [text, icon, bg, fg] = !vehicle.live
    ? [
        vehicle.status === "SOLD" ? "Sold" : "Not on sale",
        "close-circle",
        c.dangerSoft,
        c.danger,
      ]
    : vehicle.verified
      ? ["Verified", "checkmark-circle", c.successSoft, c.success]
      : ["Unverified", "alert-circle", c.warningSoft, "#7A5A1C"];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={12} color={fg} />
      <Text style={[styles.tagText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function VehicleCard({ vehicle: v, onPress, compact }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${v.title}, ${formatPrice(v.price)}`}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <View>
        <VehiclePhoto
          uri={v.image}
          style={compact ? styles.photoCompact : styles.photo}
        />
        <View style={styles.tagOver}>
          <VehicleTag vehicle={v} />
        </View>
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.price, { color: c.text }]}>
          {formatPrice(v.price)}
        </Text>
        <Text numberOfLines={1} style={[styles.cardTitle, { color: c.text }]}>
          {v.title}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.cardSub, { color: c.textSecondary }]}
        >
          {[v.year, kmText(v.kmDriven), v.fuelType].filter(Boolean).join(" · ")}
        </Text>
        {!!v.city && (
          <View style={styles.place}>
            <Ionicons
              name="location-outline"
              size={13}
              color={c.textSecondary}
            />
            <Text
              numberOfLines={1}
              style={[styles.cardSub, { color: c.textSecondary }]}
            >
              {v.city}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Photo + title + price row used in cart, requests and the request form */
export function VehicleRow({ vehicle: v, image, children }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.row}>
      <VehiclePhoto uri={image || v.image} style={styles.rowPhoto} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={2} style={[styles.rowTitle, { color: c.text }]}>
          {v.title}
        </Text>
        {children}
      </View>
    </View>
  );
}

/** Full-screen message: empty, error, login */
export function Notice({ icon, text, action, onAction }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.notice}>
      <Ionicons name={icon} size={40} color={c.textMuted} />
      <Text style={[styles.noticeText, { color: c.textSecondary }]}>
        {text}
      </Text>
      {!!action && <PrimaryButton title={action} onPress={onAction} />}
    </View>
  );
}

export function Loading() {
  const { theme } = useTheme();
  return (
    <View style={styles.notice}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
    </View>
  );
}

/** Login needed → loading → error → children(data) */
export function QueryGate({ query, loginText, children }) {
  const { user } = useAuth();
  const { openLoginSheet } = useLoginSheet();
  if (loginText && !user)
    return (
      <Notice
        icon="person-circle-outline"
        text={loginText}
        action="Log in"
        onAction={openLoginSheet}
      />
    );
  if (query.data) return children(query.data);
  if (query.isError)
    return (
      <Notice
        icon="cloud-offline-outline"
        text={apiErrorMessage(query.error)}
        action="Try again"
        onAction={() => query.refetch()}
      />
    );
  return <Loading />;
}

export function HeaderIcon({ icon, label, badge, onPress }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      style={styles.headerIcon}
    >
      <Ionicons name={icon} size={22} color={c.text} />
      {badge > 0 && (
        <View style={[styles.badge, { backgroundColor: c.danger }]}>
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function BottomSheet({ visible, title, onClose, children }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const c = theme.colors;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: c.background,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: c.text }]}>{title}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={24} color={c.text} />
            </Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const REASONS = {
  vehicle: [
    "Fake or copied photos",
    "Wrong details or price",
    "Already sold",
    "Asked for advance payment",
    "Something else",
  ],
  user: [
    "Fraud or scam",
    "Asked for advance payment",
    "Abusive messages",
    "Spam",
    "Something else",
  ],
};

/** send({ reason, details }) → promise */
export function ReportSheet({ visible, kind, onClose, send }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await send({ reason, details });
      setReason(null);
      setDetails("");
      onClose();
      Toast.show({
        type: "success",
        text1: "Report sent",
        text2: "Our team will check it.",
      });
    } catch (err) {
      onClose(); // a toast would be hidden behind the sheet
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={kind === "user" ? "Report this person" : "Report this vehicle"}
    >
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
        {REASONS[kind].map((r) => (
          <OptionRow
            key={r}
            icon="flag-outline"
            title={r}
            selected={reason === r}
            onPress={() => setReason(r)}
          />
        ))}
      </ScrollView>
      <TextInput
        value={details}
        onChangeText={setDetails}
        placeholder="Add details (optional)"
        placeholderTextColor={c.textSecondary}
        maxLength={1000}
        style={[
          styles.input,
          { color: c.text, borderColor: c.border, backgroundColor: c.surface },
        ]}
      />
      <PrimaryButton
        title="Send report"
        onPress={submit}
        loading={busy}
        disabled={!reason}
      />
    </BottomSheet>
  );
}

export const useOpenVehicle = () => {
  const router = useRouter();
  return (id) =>
    router.push({ pathname: "/used-vehicles/[id]", params: { id } });
};

const styles = StyleSheet.create({
  noPhoto: { alignItems: "center", justifyContent: "center" },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: { fontSize: 11, fontWeight: "700" },
  tagOver: { position: "absolute", top: 10, left: 10 },
  card: { borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  cardCompact: { width: 220 },
  photo: { width: "100%", aspectRatio: 16 / 9 },
  photoCompact: { width: "100%", height: 130 },
  cardBody: { padding: 12, gap: 3 },
  price: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  cardTitle: { fontSize: 15, fontWeight: "600" },
  cardSub: { fontSize: 13 },
  place: { flexDirection: "row", alignItems: "center", gap: 3 },
  row: { flexDirection: "row", gap: 12 },
  rowPhoto: { width: 96, height: 72, borderRadius: 10 },
  rowTitle: { fontSize: 15, fontWeight: "700" },
  notice: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 32,
  },
  noticeText: { fontSize: 15, textAlign: "center", lineHeight: 21 },
  headerIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  backdrop: { flex: 1, minHeight: 60 },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: "85%",
    flexShrink: 1,
  },
  sheetHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 18, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 15,
    marginTop: 4,
    marginBottom: 12,
  },
});
