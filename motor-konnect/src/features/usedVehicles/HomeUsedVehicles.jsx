// "Buy Vehicles" on Home: a few top vehicles. The full list is in the Buy Vehicle tab.
// Hidden while there is nothing to show, so Home never breaks when VehicleHub is
// asleep or unreachable.
import { FlatList, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import SectionHeader from "../home/components/SectionHeader";
import { usedVehiclesApi } from "../../services/usedVehicles.service";
import { BUY_TAB, ROOT } from "./hooks";
import { useOpenVehicle, VehicleCard } from "./ui";

const TOP = 6;

// Top = featured first, then verified, then newest
async function topVehicles() {
  const [verified, newest] = await Promise.all([
    usedVehiclesApi.list({ limit: 20, verified: "true" }),
    usedVehiclesApi.list({ limit: 20 }),
  ]);
  const all = [...(verified?.vehicles || []), ...(newest?.vehicles || [])];
  const unique = [...new Map(all.map((v) => [v.id, v])).values()];
  const score = (v) => (v.isFeatured ? 2 : 0) + (v.verified ? 1 : 0);
  return unique.sort((a, b) => score(b) - score(a)).slice(0, TOP);
}

export default function HomeUsedVehicles() {
  const router = useRouter();
  const openVehicle = useOpenVehicle();
  const { data } = useQuery({
    queryKey: [ROOT, "home"],
    queryFn: topVehicles,
  });
  if (!data?.length) return null;

  return (
    <View>
      <SectionHeader
        title="Buy Vehicles"
        onSeeAll={() => router.navigate(BUY_TAB)}
      />
      <FlatList
        horizontal
        data={data}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) => (
          <VehicleCard
            compact
            vehicle={item}
            onPress={() => openVehicle(item.id)}
          />
        )}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      />
    </View>
  );
}
