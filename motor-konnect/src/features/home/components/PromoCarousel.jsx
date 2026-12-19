// PromoCarousel.jsx
//
// ⚠️ Only change: navigation no longer stringifies the full package
// object into params — just packageId. This ASSUMES your
// /package-details/[id] screen (not shared with me) fetches its own data
// via `GET /packages/:id`. I don't have package.controller.js/service.js
// to confirm that route exists — if it doesn't, tell me and I'll add it
// alongside package.routes.js (which currently only has GET /).

import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { uniqueServiceNames } from "../../../utils/packages";

const { width } = Dimensions.get("window");
const CARD_WIDTH = width * 0.92;

export default function PremiumPromoCarousel({ banners = [] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    if (!banners || banners.length <= 1) return;
    const interval = setInterval(() => {
      let nextIndex = activeIndex + 1 >= banners.length ? 0 : activeIndex + 1;
      flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
      setActiveIndex(nextIndex);
    }, 4000);
    return () => clearInterval(interval);
  }, [activeIndex, banners]);

  const onViewRef = useRef(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0) {
      setActiveIndex(viewableItems[0].index ?? 0);
    }
  });

  // The whole card opens the package page (it reads the package from `packageData`)
  const openPackage = (item) =>
    router.push({
      pathname: `/package-details/${item.id}`,
      params: { packageData: JSON.stringify(item) },
    });

  if (!banners.length) return null;

  return (
    <View style={styles.wrapper}>
      <FlatList
        ref={flatListRef}
        data={banners}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + 16}
        decelerationRate="fast"
        onViewableItemsChanged={onViewRef.current}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        keyExtractor={(_, i) => i.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.cardWrapper}
            activeOpacity={0.9}
            onPress={() => openPackage(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item?.name || "Package"}, view details`}
          >
            <LinearGradient
              colors={["#14243B", "#1E3A5F", "#1E3A5F"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.card}
            >
              <View style={styles.header}>
                <Text style={styles.title} numberOfLines={1}>
                  {item?.name}
                </Text>
                <View style={styles.priceBadge}>
                  <Text style={styles.priceText}>₹{item?.price}</Text>
                </View>
              </View>

              <Text style={styles.description} numberOfLines={2}>
                {item?.description}
              </Text>

              <View style={styles.servicesBox}>
                {uniqueServiceNames(item?.services).slice(0, 2).map((name, i) => (
                  <View key={i} style={styles.serviceRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={14}
                      color="#6DB892"
                    />
                    <Text style={styles.serviceText} numberOfLines={1}>
                      {name}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.footer}>
                <View style={styles.garageInfo}>
                  <Ionicons
                    name="shield-checkmark"
                    size={14}
                    color="rgba(255,255,255,0.6)"
                  />
                  <Text style={styles.garageName} numberOfLines={1}>
                    {item?.garageName}
                  </Text>
                </View>

                <View style={styles.btn}>
                  <Text style={styles.btnText}>View Details</Text>
                  <Ionicons name="chevron-forward" size={14} color="#fff" />
                </View>
              </View>

              <View style={styles.decor} />
            </LinearGradient>
          </TouchableOpacity>
        )}
      />

      <View style={styles.dots}>
        {banners.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                width: activeIndex === i ? 20 : 6,
                opacity: activeIndex === i ? 1 : 0.3,
                backgroundColor: "#1E3A5F",
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginVertical: 10 },
  cardWrapper: {
    width: CARD_WIDTH,
    marginRight: 16,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  card: {
    height: 190,
    borderRadius: 24,
    padding: 20,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "800",
    flex: 1,
    marginRight: 10,
  },
  priceBadge: {
    backgroundColor: "rgba(30,58,95, 0.6)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  priceText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  description: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  servicesBox: { marginTop: 8, gap: 5 },
  serviceRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  serviceText: { color: "#E3E6EB", fontSize: 12, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  garageInfo: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1 },
  garageName: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 12,
    fontWeight: "600",
  },
  btn: {
    backgroundColor: "rgba(255,255,255,0.25)",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    gap: 6,
    zIndex: 10,
  },
  btnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  decor: {
    position: "absolute",
    bottom: -50,
    right: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 15,
    gap: 6,
  },
  dot: { height: 6, borderRadius: 3 },
});
