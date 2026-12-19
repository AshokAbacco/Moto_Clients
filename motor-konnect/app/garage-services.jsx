// Garage page: the garage's details (address, phone, email, distance, verified)
// and the services it offers. Opened by tapping a garage card.
import { useEffect, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import ScreenHeader from "../src/components/common/ScreenHeader";
import ServiceCardList from "../src/components/ServiceCardList";
import VerifiedBadge from "../src/components/VerifiedBadge";
import useAppStore from "../src/store/useAppStore";
import { flattenGarage } from "../src/services/search.service";
import {
  distanceKm,
  formatDistance,
  garageAddress,
  garageName,
  garagePosition,
} from "../src/utils/garageInfo";
import { safeBack } from "../src/utils/navigation";

const PRIMARY_BLUE = "#1E3A5F";

function InfoRow({ icon, label, value, onPress, actionIcon }) {
  const Wrap = onPress ? TouchableOpacity : View;
  return (
    <Wrap style={styles.infoRow} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={16} color={PRIMARY_BLUE} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={[styles.infoValue, !value && styles.infoMissing]} numberOfLines={3}>
          {value || "Not added by the garage"}
        </Text>
      </View>
      {onPress && actionIcon && <Ionicons name={actionIcon} size={18} color={PRIMARY_BLUE} />}
    </Wrap>
  );
}

export default function GarageServicesScreen() {
  const router = useRouter();
  const { garageId } = useLocalSearchParams();
  const garages = useAppStore((s) => s.garages);
  const garageLoading = useAppStore((s) => s.garageLoading);
  const hydrateGarages = useAppStore((s) => s.hydrateGarages);
  const refreshGarages = useAppStore((s) => s.refreshGarages);
  const userLocation = useAppStore((s) => s.userLocation);

  useEffect(() => {
    hydrateGarages({ maxAgeMs: 60 * 1000 });
  }, []);

  const garage = useMemo(
    () => garages.find((g) => String(g.id ?? g.userId) === String(garageId)) || null,
    [garages, garageId],
  );
  const rows = useMemo(() => (garage ? flattenGarage(garage) : []), [garage]);

  if (!garage) {
    return (
      <SafeAreaView edges={["left", "right", "bottom"]} style={styles.screen}>
        <ScreenHeader title="Garage" onBack={() => safeBack(router)} />
        <View style={styles.center}>
          {garageLoading ? (
            <ActivityIndicator size="large" color={PRIMARY_BLUE} />
          ) : (
            <Text style={styles.muted}>This garage is not available right now.</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const name = garageName(garage);
  const address = garageAddress(garage);
  const distance = formatDistance(distanceKm(userLocation, garage));
  const pos = garagePosition(garage);
  const phone = garage.phone ? String(garage.phone).trim() : null;
  const email = garage.email ? String(garage.email).trim() : null;
  const rating = Number(garage.avgRating ?? 4).toFixed(1);

  const openMap = () => {
    if (!pos) return;
    const label = encodeURIComponent(name);
    const url =
      Platform.OS === "ios"
        ? `http://maps.apple.com/?q=${label}&ll=${pos.lat},${pos.lng}`
        : `geo:${pos.lat},${pos.lng}?q=${pos.lat},${pos.lng}(${label})`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${pos.lat},${pos.lng}`),
    );
  };

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.screen}>
      <ScreenHeader title={name} onBack={() => safeBack(router)} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshGarages} />}
      >
        {/* garage card */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.avatar}>
              <Ionicons name="storefront" size={24} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
              <View style={styles.metaRow}>
                <Ionicons name="star" size={13} color="#B8862B" />
                <Text style={styles.metaText}>
                  {rating}
                  {garage.reviewCount ? ` (${garage.reviewCount})` : ""}
                </Text>
                {distance && (
                  <>
                    <Text style={styles.metaDot}>•</Text>
                    <Ionicons name="navigate" size={12} color={PRIMARY_BLUE} />
                    <Text style={[styles.metaText, { color: PRIMARY_BLUE }]}>{distance} away</Text>
                  </>
                )}
              </View>
            </View>
          </View>
          <VerifiedBadge verified={!!garage.isVerified} height={26} style={{ marginTop: 12 }} />

          <View style={styles.divider} />

          <InfoRow
            icon="location-outline"
            label="Address"
            value={address}
            onPress={pos ? openMap : undefined}
            actionIcon="map-outline"
          />
          <InfoRow
            icon="call-outline"
            label="Phone"
            value={phone}
            onPress={phone ? () => Linking.openURL(`tel:${phone}`).catch(() => {}) : undefined}
            actionIcon="call"
          />
          <InfoRow
            icon="mail-outline"
            label="Email"
            value={email}
            onPress={email ? () => Linking.openURL(`mailto:${email}`).catch(() => {}) : undefined}
            actionIcon="send-outline"
          />
          <InfoRow
            icon="navigate-outline"
            label="Distance from you"
            value={distance ? `${distance} away` : pos ? "Turn on location to see" : null}
          />

          {(garage.pickupDrop || garage.towingService) && (
            <View style={styles.chips}>
              {garage.pickupDrop && (
                <View style={styles.chip}>
                  <Ionicons name="car-outline" size={12} color={PRIMARY_BLUE} />
                  <Text style={styles.chipText}>Pickup & drop</Text>
                </View>
              )}
              {garage.towingService && (
                <View style={styles.chip}>
                  <Ionicons name="construct-outline" size={12} color={PRIMARY_BLUE} />
                  <Text style={styles.chipText}>Towing</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* services */}
        <ServiceCardList
          rows={rows}
          title={`Services (${rows.length})`}
          emptyText="This garage has no services live right now."
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F7FA" },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  muted: { color: "#6B7280", fontSize: 14 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E3E6EB",
    marginBottom: 20,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: PRIMARY_BLUE,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 19, fontWeight: "800", color: "#1A1D23", letterSpacing: -0.3 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, flexWrap: "wrap" },
  metaText: { fontSize: 13, fontWeight: "700", color: "#1A1D23" },
  metaDot: { color: "#B0B6BF", marginHorizontal: 2 },
  divider: { height: 1, backgroundColor: "#EEF0F3", marginVertical: 12 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#EEF2F8",
    alignItems: "center",
    justifyContent: "center",
  },
  infoLabel: { fontSize: 11, fontWeight: "700", color: "#8A919C", textTransform: "uppercase" },
  infoValue: { fontSize: 14, fontWeight: "600", color: "#1A1D23", marginTop: 1 },
  infoMissing: { color: "#9AA1AB", fontWeight: "500", fontStyle: "italic" },
  chips: { flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EEF2F8",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  chipText: { fontSize: 12, fontWeight: "700", color: PRIMARY_BLUE },
});
