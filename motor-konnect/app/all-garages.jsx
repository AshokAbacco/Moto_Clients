// "View all" from Home: every garage, nearest first.
import { useEffect, useMemo } from "react";
import { ScrollView, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import ScreenHeader from "../src/components/common/ScreenHeader";
import GarageList from "../src/features/home/components/GarageList";
import useAppStore from "../src/store/useAppStore";
import { sortByDistance } from "../src/utils/garageInfo";
import { safeBack } from "../src/utils/navigation";

export default function AllGaragesScreen() {
  const router = useRouter();
  const garages = useAppStore((s) => s.garages);
  const garageLoading = useAppStore((s) => s.garageLoading);
  const hydrateGarages = useAppStore((s) => s.hydrateGarages);
  const refreshGarages = useAppStore((s) => s.refreshGarages);
  const userLocation = useAppStore((s) => s.userLocation);

  useEffect(() => {
    hydrateGarages({ maxAgeMs: 60 * 1000 });
  }, []);

  const list = useMemo(() => sortByDistance(garages, userLocation), [garages, userLocation]);

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.screen}>
      <ScreenHeader
        title="All garages"
        subtitle={`${list.length} available`}
        onBack={() => safeBack(router)}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshGarages} />}
      >
        <GarageList garages={list} loading={garageLoading && !list.length} title="Nearest first" />
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F7FA" },
  content: { padding: 16, paddingTop: 0 },
});
