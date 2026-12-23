// Browse used vehicles: search, filters, sort. No login needed.
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useTheme } from "../../hooks/useTheme";
import useDebounce from "../../hooks/useDebounce";
import { usedVehiclesApi } from "../../services/usedVehicles.service";
import { apiErrorMessage } from "../../services/apiClient";
import { Field, PrimaryButton, SectionTitle } from "../partsOrders/ui";
import { ROOT, useChats, useVehicleCart, usePullToRefresh } from "./hooks";
import {
  BottomSheet,
  HeaderIcon,
  Loading,
  Notice,
  Screen,
  useOpenVehicle,
  VehicleCard,
} from "./ui";

const SORTS = [
  ["newest", "Newest"],
  ["price_low", "Price: low to high"],
  ["price_high", "Price: high to low"],
  ["km_low", "Least driven"],
  ["year_new", "Newest model"],
];

export function Chip({ label, selected, onPress }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      style={[
        styles.chip,
        {
          borderColor: selected ? c.primary : c.border,
          backgroundColor: selected ? c.primary : c.surface,
        },
      ]}
    >
      <Text
        style={[styles.chipText, { color: selected ? c.onPrimary : c.text }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function FilterSheet({ visible, value, onApply, onClose }) {
  const [draft, setDraft] = useState(value);
  const { data: options } = useQuery({
    queryKey: [ROOT, "filters"],
    queryFn: usedVehiclesApi.filters,
  });
  const set = (key, v) => setDraft((d) => ({ ...d, [key]: v }));
  const toggle = (key, v) => set(key, draft[key] === v ? undefined : v);
  const digits = (key) => ({
    value: draft[key] || "",
    onChangeText: (t) => set(key, t.replace(/\D/g, "") || undefined),
    keyboardType: "number-pad",
    maxLength: 10,
    style: { flex: 1 },
  });

  const groups = [
    ["category", "Type", options?.categories],
    ["fuelType", "Fuel", options?.fuelTypes],
    ["transmission", "Gearbox", options?.transmissions],
    ["city", "City", options?.cities],
    ["brand", "Brand", options?.brands],
  ];

  return (
    <BottomSheet visible={visible} title="Filter and sort" onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
        <SectionTitle>Sort by</SectionTitle>
        <View style={styles.wrap}>
          {SORTS.map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              selected={(draft.sort || "newest") === key}
              onPress={() => set("sort", key)}
            />
          ))}
        </View>
        <SectionTitle>Checked by our team</SectionTitle>
        <View style={styles.wrap}>
          <Chip
            label="Verified only"
            selected={draft.verified === "true"}
            onPress={() => toggle("verified", "true")}
          />
        </View>
        {groups.map(([key, label, values]) =>
          values?.length ? (
            <View key={key}>
              <SectionTitle>{label}</SectionTitle>
              <View style={styles.wrap}>
                {values.map((v) => (
                  <Chip
                    key={v}
                    label={v}
                    selected={draft[key] === v}
                    onPress={() => toggle(key, v)}
                  />
                ))}
              </View>
            </View>
          ) : null,
        )}
        <View style={[styles.pair, { marginTop: 18 }]}>
          <Field
            label="Min price (₹)"
            placeholder="0"
            {...digits("minPrice")}
          />
          <Field
            label="Max price (₹)"
            placeholder="Any"
            {...digits("maxPrice")}
          />
        </View>
        <View style={styles.pair}>
          <Field
            label="Model year from"
            placeholder="Any"
            {...digits("minYear")}
          />
          <Field label="Max km driven" placeholder="Any" {...digits("maxKm")} />
        </View>
      </ScrollView>
      <View style={[styles.pair, { marginTop: 12 }]}>
        <PrimaryButton
          title="Clear"
          variant="outline"
          style={{ flex: 1 }}
          onPress={() => onApply({})}
        />
        <PrimaryButton
          title="Show vehicles"
          style={{ flex: 2 }}
          onPress={() => onApply(draft)}
        />
      </View>
    </BottomSheet>
  );
}

export default function UsedVehiclesScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const openVehicle = useOpenVehicle();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const term = useDebounce(search.trim(), 400);
  const { data: cart } = useVehicleCart();
  const { data: chats } = useChats();

  const query = useInfiniteQuery({
    queryKey: [ROOT, "list", term, filters],
    queryFn: ({ pageParam }) =>
      usedVehiclesApi.list({
        ...filters,
        search: term || undefined,
        page: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last?.hasMore ? last.page + 1 : undefined),
    placeholderData: (previous) => previous,
  });
  const pull = usePullToRefresh(query.refetch);

  // A vehicle added while scrolling can repeat on the next page
  const seen = new Set();
  const vehicles = (query.data?.pages || [])
    .flatMap((p) => p?.vehicles || [])
    .filter((v) => !seen.has(v.id) && seen.add(v.id));
  const active = Object.entries(filters).filter(
    ([key, v]) => v && !(key === "sort" && v === "newest"),
  ).length;

  return (
    <Screen
      tab
      title="Buy Vehicle"
      right={
        <View style={{ flexDirection: "row" }}>
          <HeaderIcon
            icon="chatbubbles-outline"
            label="Chats"
            badge={chats?.unreadCount}
            onPress={() => router.push("/used-vehicles/chats")}
          />
          <HeaderIcon
            icon="cart-outline"
            label="Vehicle cart"
            badge={cart?.length}
            onPress={() => router.push("/used-vehicles/cart")}
          />
        </View>
      }
    >
      <View style={styles.searchRow}>
        <View
          style={[
            styles.search,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <Ionicons name="search" size={18} color={c.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Brand, model or city"
            placeholderTextColor={c.textSecondary}
            returnKeyType="search"
            style={[styles.searchInput, { color: c.text }]}
          />
          {!!search && (
            <Pressable
              onPress={() => setSearch("")}
              hitSlop={10}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={c.textSecondary} />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            active ? `Filters, ${active} active` : "Filters and sort"
          }
          style={[
            styles.filterBtn,
            {
              backgroundColor: active ? c.primary : c.surface,
              borderColor: active ? c.primary : c.border,
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={active ? c.onPrimary : c.text}
          />
        </Pressable>
      </View>

      {query.isPending ? (
        <Loading />
      ) : query.isError && !vehicles.length ? (
        <Notice
          icon="cloud-offline-outline"
          text={apiErrorMessage(query.error)}
          action="Try again"
          onAction={() => query.refetch()}
        />
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(v) => v.id}
          renderItem={({ item }) => (
            <VehicleCard vehicle={item} onPress={() => openVehicle(item.id)} />
          )}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <Pressable
              onPress={() => router.push("/used-vehicles/sell")}
              accessibilityRole="button"
              style={[
                styles.sell,
                { backgroundColor: c.primarySoft, borderColor: c.border },
              ]}
            >
              <Ionicons name="pricetag-outline" size={20} color={c.primary} />
              <Text style={[styles.sellText, { color: c.text }]}>
                Sell your vehicle
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={c.textSecondary}
              />
            </Pressable>
          }
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.5}
          onEndReached={() =>
            query.hasNextPage &&
            !query.isFetchingNextPage &&
            query.fetchNextPage()
          }
          refreshControl={
            <RefreshControl
              {...pull}
              tintColor={c.primary}
              colors={[c.primary]}
            />
          }
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivityIndicator color={c.primary} />
            ) : null
          }
          ListEmptyComponent={
            term || active ? (
              <Notice
                icon="search-outline"
                text="No vehicles match. Try a different search or clear the filters."
                action="Clear all"
                onAction={() => {
                  setSearch("");
                  setFilters({});
                }}
              />
            ) : (
              <Notice
                icon="car-sport-outline"
                text="No used vehicles on sale right now. Please check again soon."
              />
            )
          }
        />
      )}
      {sheetOpen && (
        <FilterSheet
          visible
          value={filters}
          onClose={() => setSheetOpen(false)}
          onApply={(next) => {
            setFilters(next);
            setSheetOpen(false);
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: "row", gap: 10, padding: 16, paddingBottom: 4 },
  search: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15, height: "100%" },
  filterBtn: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { padding: 16, gap: 14, flexGrow: 1 },
  sell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  sellText: { flex: 1, fontSize: 15, fontWeight: "700" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  pair: { flexDirection: "row", gap: 12 },
});
