// HomeScreen.jsx
import { Animated, StyleSheet, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../hooks/useTheme";
import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";

import SectionRenderer from "./components/SectionRenderer";
import StickyHeader from "./components/StickyHeader";
import HomeHeader from "./components/HomeHeader";
import api from "../../services/apiClient";
import {
  searchGaragesAndServices,
  flattenAllGarageServices,
  flattenGarage,
} from "../../services/search.service";
import { useCart } from "../../hooks/useCart";

import { useAuth } from "../../providers/AuthProvider";
import { useLoginSheet } from "../../providers/LoginSheetProvider";
import useAppStore from "../../store/useAppStore";
import CartBar from "../../features/gostore/components/CartBar";
import { useRouter } from "expo-router";
import { sortByDistance } from "../../utils/garageInfo";

// How many cards Home shows before "View all"
const HOME_SERVICES = 6;
const HOME_GARAGES = 4;

export default function HomeScreen() {
  const { theme } = useTheme();
  const scrollY = useRef(new Animated.Value(0)).current;

  const [refreshing, setRefreshing] = useState(false);
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null); // null = not searching
  const [searching, setSearching] = useState(false);

  // `category` (CAR/BIKE/WASHING) — matches your real seeded vehicleType
  // values (VehicleSelector.jsx fixed from "WASH" to "WASHING"). Sent to
  // /services and /packages, and used to filter Home's service listing.
  const [category, setCategory] = useState("CAR");

  const { user } = useAuth();
  const { openLoginSheet } = useLoginSheet();
  const { cartItems } = useCart(); // ✅ real cart — used to detect the active garage

  // ── Global store: vehicle type + garages cache ──
  const activeVehicleType = useAppStore((s) => s.activeVehicleType);
  const hydrateVehicleType = useAppStore((s) => s.hydrateVehicleType);
  const garages = useAppStore((s) => s.garages);
  const garageLoading = useAppStore((s) => s.garageLoading);
  const hydrateGarages = useAppStore((s) => s.hydrateGarages);
  const refreshGarages = useAppStore((s) => s.refreshGarages);
  const getGarageById = useAppStore((s) => s.getGarageById);
  const userLocation = useAppStore((s) => s.userLocation);
  const homePriority = useAppStore((s) => s.homePriority);
  const hydrateHomePriority = useAppStore((s) => s.hydrateHomePriority);
  const router = useRouter();

  useEffect(() => {
    hydrateHomePriority();
  }, []);

  useFocusEffect(
    useCallback(() => {
      hydrateVehicleType();
      hydrateGarages({ maxAgeMs: 60 * 1000 }); // reloads in the background if older than a minute
    }, []),
  );

  useEffect(() => {
    loadServices();
  }, [category]);

  const loadServices = async () => {
    try {
      const [serviceRes, packageRes] = await Promise.all([
        api.get(`/services?vehicleType=${category}`),
        api.get(`/packages?vehicleType=${category}`),
      ]);
      setServices(serviceRes.data);
      const rawPackages = packageRes.data?.data || [];
      const formattedPackages = rawPackages.map((pkg) => ({
        ...pkg,
        garageId: pkg.userId || pkg.garageId,
        garageName: pkg.garageName || "Unknown Garage",
      }));
      setPackages(formattedPackages);
    } catch (err) {
      console.log("❌ loadServices ERROR:", err);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadServices(), refreshGarages(), hydrateVehicleType()]);
    setRefreshing(false);
  };

  useEffect(() => {
    if (!user) openLoginSheet();
  }, []);

  // ── Search: garage-linked rows only (real garageId, bookable) ──
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }

    let cancelled = false;
    const run = async () => {
      setSearching(true);
      const found = searchGaragesAndServices(garages, q);
      if (!cancelled) {
        setSearchResults({ garageRows: found.services, garages: found.garages });
        setSearching(false);
      }
    };

    const debounce = setTimeout(run, 300);
    return () => {
      cancelled = true;
      clearTimeout(debounce);
    };
  }, [searchQuery, garages]);

  const isSearching = searchQuery.trim().length > 0;

  // ✅ Real, garage-linked, ACTIVE services for Home's default listing,
  // filtered by the selected CAR/BIKE/WASHING button.
  // All services for the selected Car/Bike/Washing button, nearest garage first
  const allServiceRows = useMemo(() => {
    const rows = flattenAllGarageServices(garages, { limit: Infinity, category });
    return sortByDistance(rows, userLocation, (r) => getGarageById(r.garageId));
  }, [garages, category, userLocation]);
  const garageServiceRows = allServiceRows.slice(0, HOME_SERVICES);

  // Garages, nearest first
  const sortedGarages = useMemo(
    () => sortByDistance(garages, userLocation),
    [garages, userLocation],
  );

  // ✅ "More from this garage" — once the cart is locked to a garage,
  // show the rest of that garage's active services right on Home.
  const activeCartGarageId = useMemo(() => {
    const laborItem = cartItems.find(
      (i) => i.source === "service" || i.source === "package",
    );
    return laborItem?.garageId ?? null;
  }, [cartItems]);

  const moreFromGarageRows = useMemo(() => {
    if (!activeCartGarageId) return [];
    const garage = getGarageById(activeCartGarageId);
    if (!garage) return [];
    const inCartIds = new Set(cartItems.map((i) => String(i.id)));
    return flattenGarage(garage).filter(
      (row) => !inCartIds.has(String(row.serviceId)),
    );
  }, [activeCartGarageId, garages, cartItems]);

  const activeCartGarageName = cartItems.find(
    (i) => i.source === "service" || i.source === "package",
  )?.garageName;

  const sections = useMemo(() => {
    if (isSearching) {
      const q = searchQuery.trim();
      const matchedGarages = searchResults?.garages || [];
      const garageSection = matchedGarages.length
        ? {
            id: "garage-name-matches",
            type: "garages",
            data: matchedGarages,
            title: "Garages",
          }
        : null;
      const serviceSection = {
        id: "garage-matches",
        type: "unifiedSearch",
        data: searchResults?.garageRows || [],
        loading: searching || garageLoading,
        title: matchedGarages.length ? "Services" : undefined,
        emptyText: `No services match "${q}". Try another word.`,
      };
      return (
        homePriority === "garages"
          ? [garageSection, serviceSection]
          : [serviceSection, garageSection]
      ).filter(Boolean);
    }

    const sects = [
      { id: "carousel", type: "carousel", data: packages },
      {
        id: "vehicleSelector",
        type: "vehicleSelector",
        selected: category,
        onChange: setCategory,
      },
    ];

    if (moreFromGarageRows.length) {
      sects.push({
        id: "more-from-garage",
        type: "unifiedSearch",
        data: moreFromGarageRows,
        title: `More from ${activeCartGarageName || "this garage"}`,
      });
    }

    const servicesSection = {
      id: "services",
      type: "unifiedSearch",
      data: garageServiceRows,
      loading: garageLoading,
      title: "Popular Services Near You",
      totalCount: allServiceRows.length,
      onViewAll:
        allServiceRows.length > garageServiceRows.length
          ? () => router.push({ pathname: "/all-services", params: { category } })
          : undefined,
    };
    const garagesSection = {
      id: "garages",
      type: "garages",
      data: sortedGarages.slice(0, HOME_GARAGES),
      loading: garageLoading,
      title: "Garages Near You",
      totalCount: sortedGarages.length,
      onViewAll:
        sortedGarages.length > HOME_GARAGES
          ? () => router.push("/all-garages")
          : undefined,
    };

    sects.push(
      { id: "priority", type: "priorityToggle" },
      ...(homePriority === "garages"
        ? [garagesSection, servicesSection]
        : [servicesSection, garagesSection]),
      { id: "used-vehicles", type: "usedVehicles" },
      { id: "membership", type: "membership" },
      { id: "curated", type: "curated", data: packages },
      { id: "assist", type: "assist" },
    );

    return sects;
  }, [
    garageServiceRows,
    allServiceRows,
    sortedGarages,
    homePriority,
    moreFromGarageRows,
    activeCartGarageName,
    packages,
    garages,
    garageLoading,
    activeVehicleType,
    category,
    isSearching,
    searchResults,
    searching,
    searchQuery,
  ]);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      edges={["top"]}
    >
      <StickyHeader
        scrollY={scrollY}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchClear={() => setSearchQuery("")}
      />

      <Animated.FlatList
        data={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.sectionWrapper}>
            <SectionRenderer section={item} />
          </View>
        )}
        ListHeaderComponent={
          !isSearching ? (
            <View style={styles.homeHeaderWrap}>
              <HomeHeader />
            </View>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: 24 }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
      />

      <CartBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  homeHeaderWrap: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  sectionWrapper: { paddingHorizontal: 16, marginBottom: 16 },
});
