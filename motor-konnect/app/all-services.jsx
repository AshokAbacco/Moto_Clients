// "View all" from Home: every service for the selected Car / Bike / Washing type,
// nearest garage first.
import { useEffect, useMemo } from "react";
import { ScrollView, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import ScreenHeader from "../src/components/common/ScreenHeader";
import ServiceCardList from "../src/components/ServiceCardList";
import useAppStore from "../src/store/useAppStore";
import { flattenAllGarageServices } from "../src/services/search.service";
import { sortByDistance } from "../src/utils/garageInfo";
import { safeBack } from "../src/utils/navigation";

const TITLES = { CAR: "Car services", BIKE: "Bike services", WASHING: "Washing services" };

export default function AllServicesScreen() {
  const router = useRouter();
  const { category = "CAR" } = useLocalSearchParams();
  const garages = useAppStore((s) => s.garages);
  const garageLoading = useAppStore((s) => s.garageLoading);
  const hydrateGarages = useAppStore((s) => s.hydrateGarages);
  const refreshGarages = useAppStore((s) => s.refreshGarages);
  const getGarageById = useAppStore((s) => s.getGarageById);
  const userLocation = useAppStore((s) => s.userLocation);

  useEffect(() => {
    hydrateGarages({ maxAgeMs: 60 * 1000 });
  }, []);

  const rows = useMemo(() => {
    const all = flattenAllGarageServices(garages, { limit: Infinity, category });
    return sortByDistance(all, userLocation, (r) => getGarageById(r.garageId));
  }, [garages, category, userLocation]);

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.screen}>
      <ScreenHeader
        title={TITLES[category] || "All services"}
        subtitle={`${rows.length} available`}
        onBack={() => safeBack(router)}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshGarages} />}
      >
        <ServiceCardList rows={rows} loading={garageLoading && !rows.length} />
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F7FA" },
  content: { padding: 16 },
});
