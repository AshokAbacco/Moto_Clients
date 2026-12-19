// app/sub-service/[id].jsx
//
// Reached by tapping a ServiceCard's body (not its Add button). Full
// detail view: image, description, price. Cart logic now goes through
// the shared useAddToCart hook instead of a copy-pasted Alert — same
// "different garage" conflict behavior as ServiceCard everywhere else.

import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import api from "../../src/services/apiClient";
import { useTheme } from "../../src/hooks/useTheme";
import useAppStore from "../../src/store/useAppStore";
import { useAddToCart } from "../../src/hooks/useAddToCart";
import { getServicePrice } from "../../src/utils/pricing";
import { safeBack } from "../../src/utils/navigation";
import ScreenHeader from "../../src/components/common/ScreenHeader";
import ServiceImage from "../../src/components/ServiceImage";
import VerifiedBadge from "../../src/components/VerifiedBadge";
import { distanceKm, formatDistance } from "../../src/utils/garageInfo";

// Photos at the top of the page, swipe to see more
function PhotoCarousel({ images }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const list = images.length ? images : [null]; // null → Motor Konnect logo
  return (
    <View>
      <FlatList
        data={list}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(u, i) => `${u || "default"}-${i}`}
        onMomentumScrollEnd={(e) =>
          setIndex(Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1)))
        }
        renderItem={({ item }) => (
          <ServiceImage uri={item} style={{ width, height: 240 }} />
        )}
      />
      {list.length > 1 && (
        <View style={styles.dots}>
          {list.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      )}
      {list.length > 1 && (
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {index + 1}/{list.length}
          </Text>
        </View>
      )}
    </View>
  );
}

function Stars({ value, size = 13 }) {
  return (
    <View style={{ flexDirection: "row", gap: 1 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          name={n <= Math.round(value) ? "star" : "star-outline"}
          size={size}
          color="#E5A823"
        />
      ))}
    </View>
  );
}

// Customer reviews at the bottom, as swipeable cards
function ReviewCarousel({ reviews }) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 64, 340);
  return (
    <FlatList
      data={reviews}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + 12}
      decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
      keyExtractor={(r, i) => String(r.id ?? i)}
      renderItem={({ item }) => (
        <View style={[styles.reviewCard, { width: cardWidth }]}>
          <View style={styles.reviewTop}>
            <View style={styles.reviewAvatar}>
              <Text style={styles.reviewInitial}>
                {String(item.customerName || "?").trim().charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.reviewName} numberOfLines={1}>
                {item.customerName}
              </Text>
              <Stars value={item.rating} size={12} />
            </View>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#C5CBD3" />
          </View>
          <Text style={styles.reviewText} numberOfLines={6}>
            {item.comment}
          </Text>
        </View>
      )}
    />
  );
}

const PRIMARY_BLUE = "#1E3A5F";

export default function SubServiceDetails() {
  const { id, garageId } = useLocalSearchParams();
  const router = useRouter();
  const { theme } = useTheme();

  const activeVehicleType = useAppStore((s) => s.activeVehicleType);
  const userLocation = useAppStore((s) => s.userLocation);
  const getGarageById = useAppStore((s) => s.getGarageById);
  const { addServiceToCart, isInCart, removeFromCart } = useAddToCart();

  const [service, setService] = useState(null);
  const [garage, setGarage] = useState(null);
  const [garageName, setGarageName] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    init();
  }, [id, garageId]);

  const init = async () => {
    setLoading(true);
    try {
      const cachedGarage = getGarageById(garageId);
      let found = null;
      cachedGarage?.services?.forEach((main) => {
        main.sections?.forEach((section) => {
          section.services?.forEach((svc) => {
            if (String(svc.id) === String(id)) found = svc;
          });
        });
      });

      if (found) {
        setService(found);
        setGarage(cachedGarage);
        setGarageName(cachedGarage.companyName || cachedGarage.name);
        return;
      }

      // Confirmed-working route: GET /services/sub-services/:id
      // (used only if this service isn't found in the garage cache —
      // e.g. reached via a link that didn't carry a garageId).
      if (id) {
        const res = await api.get(`/services/sub-services/${id}`);
        setService(res.data);
        setGarageName(res.data?.section?.mainService?.name || null);
      }
    } catch (err) {
      console.log("INIT ERROR:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const {
    final: finalPrice,
    original: originalPrice,
    discountPct,
  } = service
    ? getServicePrice(service, activeVehicleType)
    : { final: 0, original: 0, discountPct: 0 };
  const hasDiscount = originalPrice > finalPrice;
  const added = service ? isInCart(service.id) : false;
  const photos = service
    ? [...new Set([service.image, ...(service.images || [])].filter(Boolean))]
    : [];
  const reviews = service?.reviews || [];
  const distance = formatDistance(distanceKm(userLocation, garage));

  const handleAddToCart = () => {
    if (added) {
      removeFromCart(service.id);
      return;
    }
    addServiceToCart(
      {
        id: service.id,
        title: service.name,
        price: finalPrice,
        carType: activeVehicleType,
        image: service.image || null,
        source: "service",
        slug: service.slug,
        garageId,
        garageName,
        garage,
      },
      { onAdded: () => router.push("/cart") },
    );
  };

  if (loading) {
    return (
      <SafeAreaView edges={["left", "right", "bottom"]} style={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={{ marginTop: 10 }}>Loading...</Text>
      </SafeAreaView>
    );
  }

  if (!service) {
    return (
      <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1 }}>
        <ScreenHeader title="Service" onBack={() => safeBack(router)} />
        <View style={styles.centered}>
          <Text style={{ color: "#6B7280" }}>Service not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["left", "right", "bottom"]}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <ScreenHeader title={service.name} onBack={() => safeBack(router)} />

      <ScrollView showsVerticalScrollIndicator={false}>
        <PhotoCarousel images={photos} />

        <View style={styles.content}>
          <Text style={styles.title}>{service.name}</Text>

          {garageName && (
            <TouchableOpacity
              style={styles.garageLine}
              disabled={!garageId}
              onPress={() =>
                router.push({ pathname: "/garage-services", params: { garageId } })
              }
            >
              <Ionicons name="storefront-outline" size={14} color="#6B7280" />
              <Text style={styles.garageNameText}>{garageName}</Text>
              {garageId ? (
                <Ionicons name="chevron-forward" size={14} color="#9AA1AB" />
              ) : null}
            </TouchableOpacity>
          )}

          <View style={styles.badgeRow}>
            {garage && <VerifiedBadge verified={!!garage.isVerified} height={22} />}
            {service.reviewCount > 0 && (
              <View style={styles.metaPill}>
                <Ionicons name="star" size={12} color="#E5A823" />
                <Text style={styles.metaPillText}>
                  {Number(service.rating).toFixed(1)} ({service.reviewCount})
                </Text>
              </View>
            )}
            {distance && (
              <View style={styles.metaPill}>
                <Ionicons name="navigate" size={12} color={PRIMARY_BLUE} />
                <Text style={styles.metaPillText}>{distance} away</Text>
              </View>
            )}
          </View>

          <View style={styles.priceCard}>
            <View>
              <Text style={styles.priceLabel}>
                Price for your {String(activeVehicleType || "car").replace(/_/g, " ").toLowerCase()}
              </Text>
              <View style={styles.priceRow}>
                {hasDiscount && (
                  <Text style={styles.originalPrice}>₹{originalPrice}</Text>
                )}
                <Text style={styles.price}>₹{finalPrice}</Text>
              </View>
              {hasDiscount && (
                <Text style={styles.saveText}>You save ₹{originalPrice - finalPrice}</Text>
              )}
            </View>
            {hasDiscount && (
              <View style={styles.offTag}>
                <Text style={styles.offTagText}>{discountPct}%</Text>
                <Text style={styles.offTagSub}>OFF</Text>
              </View>
            )}
          </View>

          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.desc}>
            {service.description?.trim()
              ? service.description
              : "No description available"}
          </Text>
        </View>

        {reviews.length > 0 && (
          <View style={styles.reviewsBlock}>
            <View style={styles.reviewsHead}>
              <Text style={styles.sectionTitle}>Customer reviews</Text>
              <View style={styles.reviewsAvg}>
                <Stars value={service.rating || 0} size={13} />
                <Text style={styles.reviewsAvgText}>
                  {Number(service.rating || 0).toFixed(1)}
                </Text>
              </View>
            </View>
            <ReviewCarousel reviews={reviews} />
          </View>
        )}
        <View style={{ height: 16 }} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.bookBtn, added && styles.bookBtnAdded]}
          onPress={handleAddToCart}
        >
          <Text style={styles.bookText}>
            {added ? "Remove from Cart" : "Add to Cart"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  headerTitle: {
    fontWeight: "700",
    fontSize: 16,
    flex: 1,
    textAlign: "center",
    marginHorizontal: 8,
  },
  dots: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    flexDirection: "row",
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.6)" },
  dotOn: { width: 18, backgroundColor: "#fff" },
  counter: {
    position: "absolute",
    top: 10,
    right: 12,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  counterText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  content: { padding: 16 },
  title: { fontSize: 22, fontWeight: "800", color: "#1A1D23", letterSpacing: -0.3 },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EEF2F8",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  metaPillText: { fontSize: 12, fontWeight: "700", color: "#1A1D23" },
  priceCard: {
    marginTop: 16,
    marginBottom: 20,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#F2FAF5",
    borderWidth: 1,
    borderColor: "#D5EEDD",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  priceLabel: { fontSize: 12, fontWeight: "700", color: "#4B5563" },
  saveText: { fontSize: 12, fontWeight: "700", color: "#15803D", marginTop: 2 },
  offTag: {
    backgroundColor: "#16A34A",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  offTagText: { color: "#fff", fontSize: 18, fontWeight: "900" },
  offTagSub: { color: "#fff", fontSize: 10, fontWeight: "800", marginTop: -2 },
  reviewsBlock: { marginTop: 4 },
  reviewsHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  reviewsAvg: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  reviewsAvgText: { fontSize: 13, fontWeight: "800", color: "#1A1D23" },
  reviewCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E3E6EB",
  },
  reviewTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY_BLUE,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewInitial: { color: "#fff", fontWeight: "800", fontSize: 15 },
  reviewName: { fontSize: 14, fontWeight: "800", color: "#1A1D23", marginBottom: 2 },
  reviewText: { fontSize: 13, lineHeight: 19, color: "#374151" },
  garageLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
  },
  garageNameText: { fontSize: 13, color: "#6B7280", fontWeight: "600" },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 2,
  },
  price: { fontSize: 26, fontWeight: "900", color: "#15803D" },
  originalPrice: {
    fontSize: 16,
    color: "#8A919C",
    textDecorationLine: "line-through",
  },
  sectionTitle: { fontSize: 16, fontWeight: "600", marginBottom: 6 },
  desc: { fontSize: 14, lineHeight: 20 },
  footer: { padding: 16 },
  bookBtn: {
    backgroundColor: "#1E3A5F",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  bookBtnAdded: { backgroundColor: "#B3261E" },
  bookText: { color: "#fff", fontWeight: "700" },
});
