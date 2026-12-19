// app/package-details/[id].jsx — package page: what's included, the garage, and the price.
import { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useCart } from "../../src/hooks/useCart";
import { safeBack } from "../../src/utils/navigation";
import ScreenHeader from "../../src/components/common/ScreenHeader";
import VerifiedBadge from "../../src/components/VerifiedBadge";
import useAppStore from "../../src/store/useAppStore";
import {
  distanceKm,
  formatDistance,
  garageAddress,
} from "../../src/utils/garageInfo";
import { uniqueServiceNames } from "../../src/utils/packages";

const PRIMARY_BLUE = "#1E3A5F";
const SHOW_FIRST = 8;

export default function PackageDetailsScreen() {
  const { packageData } = useLocalSearchParams();
  const router = useRouter();
  const { addToCart, cartItems, clearCart } = useCart();
  const getGarageById = useAppStore((s) => s.getGarageById);
  const userLocation = useAppStore((s) => s.userLocation);
  const [showAll, setShowAll] = useState(false);

  const pkg = useMemo(() => {
    try {
      return packageData ? JSON.parse(packageData) : null;
    } catch {
      return null;
    }
  }, [packageData]);

  if (!pkg) {
    return (
      <SafeAreaView edges={["left", "right", "bottom"]} style={styles.container}>
        <ScreenHeader title="Package" onBack={() => safeBack(router)} />
        <View style={styles.center}>
          <Text style={styles.muted}>This package could not be opened.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const gId = pkg.garageId || pkg.userId || pkg.user?.id;
  const garage = getGarageById(gId);
  const gName = garage?.companyName || pkg.garageName || pkg.user?.companyName || "Garage";
  const address = garageAddress(garage) || pkg.address || pkg.user?.address || null;
  const phone = garage?.phone || pkg.phone || pkg.user?.phone || null;
  const email = garage?.email || pkg.email || pkg.user?.email || null;
  const distance = formatDistance(distanceKm(userLocation, garage));
  const services = uniqueServiceNames(pkg.services);
  const visible = showAll ? services : services.slice(0, SHOW_FIRST);

  const handleAddToCart = () => {
    const existingService = cartItems.find(
      (item) => item.source === "service" || item.source === "package",
    );

    const executeAdd = () => {
      if (!gId) {
        Alert.alert("Error", "Garage ID not found. Please try refreshing the home screen.");
        return;
      }
      addToCart({
        id: pkg.id,
        title: pkg.name,
        price: pkg.price,
        source: "package",
        garageId: gId,
        garageName: gName,
        // Services included, so the booking sends them to the garage
        services: services.map((serviceName) => ({ serviceName })),
        // Garage details for the confirm screen
        garage: {
          id: gId,
          name: gName,
          address: address || "Address Not Available",
          phone: phone || "Phone Not Available",
          email: email || "Email Not Available",
        },
        quantity: 1,
      });
      router.push("/cart");
    };

    if (existingService && String(existingService.garageId) !== String(gId)) {
      Alert.alert(
        "Replace Cart Items?",
        `Your cart has items from "${existingService.garageName}". You can only book with one garage at a time.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Continue",
            onPress: () => {
              clearCart();
              executeAdd();
            },
          },
        ],
      );
    } else {
      executeAdd();
    }
  };

  const inCart = cartItems.some((i) => i.source === "package" && String(i.id) === String(pkg.id));

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.container}>
      <ScreenHeader title="Package Details" onBack={() => safeBack(router)} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* hero */}
        <LinearGradient
          colors={["#14243B", "#1E3A5F", "#2B5283"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTag}>
            <Ionicons name="gift-outline" size={12} color="#fff" />
            <Text style={styles.heroTagText}>SERVICE PACKAGE</Text>
          </View>
          <Text style={styles.heroTitle}>{pkg.name}</Text>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Ionicons name="checkmark-done" size={14} color="#9BE3B8" />
              <Text style={styles.heroStatText}>
                {services.length} service{services.length === 1 ? "" : "s"} included
              </Text>
            </View>
            <View style={styles.heroStat}>
              <Ionicons name="wallet-outline" size={14} color="#9BE3B8" />
              <Text style={styles.heroStatText}>Pay at the garage</Text>
            </View>
          </View>
          <Text style={styles.heroPriceLabel}>Package price</Text>
          <Text style={styles.heroPrice}>₹{Number(pkg.price || 0).toLocaleString("en-IN")}</Text>
          <View style={styles.heroDecor} />
        </LinearGradient>

        {/* about */}
        {!!pkg.description?.trim() && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>About this package</Text>
            <Text style={styles.description}>{pkg.description.trim()}</Text>
          </View>
        )}

        {/* included */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>{"What's included"}</Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{services.length}</Text>
            </View>
          </View>
          {services.length === 0 ? (
            <Text style={styles.muted}>The garage has not listed the services yet.</Text>
          ) : (
            visible.map((name, i) => (
              <View key={name} style={[styles.serviceRow, i === visible.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={13} color="#fff" />
                </View>
                <Text style={styles.serviceText}>{name}</Text>
              </View>
            ))
          )}
          {services.length > SHOW_FIRST && (
            <TouchableOpacity style={styles.moreBtn} onPress={() => setShowAll((v) => !v)}>
              <Text style={styles.moreBtnText}>
                {showAll ? "Show less" : `Show all ${services.length} services`}
              </Text>
              <Ionicons name={showAll ? "chevron-up" : "chevron-down"} size={16} color={PRIMARY_BLUE} />
            </TouchableOpacity>
          )}
        </View>

        {/* garage */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={garage ? 0.8 : 1}
          disabled={!garage}
          onPress={() => router.push({ pathname: "/garage-services", params: { garageId: gId } })}
        >
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>Garage</Text>
            {garage && <Ionicons name="chevron-forward" size={18} color="#9AA1AB" />}
          </View>
          <View style={styles.garageTop}>
            <View style={styles.garageAvatar}>
              <Ionicons name="storefront" size={20} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.garageName}>{gName}</Text>
              {distance && <Text style={styles.garageDistance}>{distance} away</Text>}
            </View>
            {garage && <VerifiedBadge verified={!!garage.isVerified} height={20} />}
          </View>
          {address && (
            <View style={styles.garageLine}>
              <Ionicons name="location-outline" size={15} color="#6B7280" />
              <Text style={styles.garageLineText}>{address}</Text>
            </View>
          )}
          {phone && (
            <TouchableOpacity
              style={styles.garageLine}
              onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
            >
              <Ionicons name="call-outline" size={15} color={PRIMARY_BLUE} />
              <Text style={[styles.garageLineText, { color: PRIMARY_BLUE, fontWeight: "700" }]}>{phone}</Text>
            </TouchableOpacity>
          )}
        </TouchableOpacity>

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={16} color="#475569" />
          <Text style={styles.noteText}>
            No online payment. The garage confirms your booking and you pay at the garage.
          </Text>
        </View>
      </ScrollView>

      {/* sticky bottom bar */}
      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.bottomLabel}>Total</Text>
          <Text style={styles.bottomPrice}>₹{Number(pkg.price || 0).toLocaleString("en-IN")}</Text>
        </View>
        <TouchableOpacity
          style={[styles.bookBtn, inCart && styles.bookBtnDone]}
          onPress={inCart ? () => router.push("/cart") : handleAddToCart}
          activeOpacity={0.85}
        >
          <Ionicons name={inCart ? "cart" : "add-circle-outline"} size={18} color="#fff" />
          <Text style={styles.bookBtnText}>{inCart ? "Go to cart" : "Add to cart"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F7FA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  muted: { color: "#6B7280", fontSize: 14 },
  content: { padding: 16, paddingBottom: 24, gap: 14 },
  hero: { borderRadius: 22, padding: 20, overflow: "hidden" },
  heroTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  heroTagText: { color: "#fff", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  heroTitle: { color: "#fff", fontSize: 24, fontWeight: "900", marginTop: 12, letterSpacing: -0.4 },
  heroStats: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 10 },
  heroStat: { flexDirection: "row", alignItems: "center", gap: 5 },
  heroStatText: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600" },
  heroPriceLabel: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: "700", marginTop: 18 },
  heroPrice: { color: "#fff", fontSize: 34, fontWeight: "900", letterSpacing: -0.5 },
  heroDecor: {
    position: "absolute",
    right: -40,
    top: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E3E6EB",
  },
  cardTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#1A1D23", marginBottom: 8 },
  description: { fontSize: 15, lineHeight: 23, color: "#374151" },
  countPill: { backgroundColor: "#EEF2F8", borderRadius: 10, paddingHorizontal: 9, paddingVertical: 2, marginBottom: 8 },
  countPillText: { fontSize: 13, fontWeight: "800", color: PRIMARY_BLUE },
  serviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#22A06B",
    alignItems: "center",
    justifyContent: "center",
  },
  serviceText: { flex: 1, fontSize: 15, color: "#1F2937", fontWeight: "500" },
  moreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#F3F6FA",
  },
  moreBtnText: { fontSize: 14, fontWeight: "700", color: PRIMARY_BLUE },
  garageTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  garageAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: PRIMARY_BLUE,
    alignItems: "center",
    justifyContent: "center",
  },
  garageName: { fontSize: 16, fontWeight: "800", color: "#1A1D23" },
  garageDistance: { fontSize: 12, fontWeight: "700", color: PRIMARY_BLUE, marginTop: 2 },
  garageLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  garageLineText: { flex: 1, fontSize: 14, color: "#4B5563" },
  note: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "#EAF0F7",
    borderRadius: 14,
    padding: 12,
  },
  noteText: { flex: 1, fontSize: 13, color: "#334155", lineHeight: 19 },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E3E6EB",
  },
  bottomLabel: { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  bottomPrice: { fontSize: 22, fontWeight: "900", color: "#1A1D23" },
  bookBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: PRIMARY_BLUE,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },
  bookBtnDone: { backgroundColor: "#2E7D5B" },
  bookBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});
