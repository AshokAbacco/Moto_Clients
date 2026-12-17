// Used vehicles the buyer saved. Separate from the services and spare-parts carts.
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../services/usedVehicles.service";
import { formatPrice } from "../gostore/utils/price";
import { Card, PrimaryButton } from "../partsOrders/ui";
import { BUY_TAB, useAction, useVehicleCart } from "./hooks";
import {
  Notice,
  QueryGate,
  Screen,
  toastError,
  useOpenVehicle,
  VehicleRow,
  VehicleTag,
} from "./ui";

export default function UsedVehicleCartScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const openVehicle = useOpenVehicle();
  const query = useVehicleCart();
  const remove = useAction(used.removeFromCart, { onError: toastError });

  const renderItem = ({ item: { vehicleId, vehicle } }) => (
    <Card>
      <Pressable
        onPress={() => openVehicle(vehicleId)}
        accessibilityRole="button"
      >
        <VehicleRow vehicle={vehicle}>
          <Text style={[styles.price, { color: c.text }]}>
            {formatPrice(vehicle.price)}
          </Text>
          <VehicleTag vehicle={vehicle} />
        </VehicleRow>
      </Pressable>
      <View style={styles.actions}>
        <PrimaryButton
          title="Remove"
          variant="danger"
          style={{ flex: 1 }}
          loading={remove.isPending && remove.variables === vehicleId}
          onPress={() => remove.mutate(vehicleId)}
        />
        {vehicle.live && (
          <PrimaryButton
            title="Buy request"
            style={{ flex: 1 }}
            onPress={() =>
              router.push({
                pathname: "/used-vehicles/request/[id]",
                params: { id: vehicleId },
              })
            }
          />
        )}
      </View>
    </Card>
  );

  return (
    <Screen title="Vehicle cart">
      <QueryGate query={query} loginText="Log in to see your vehicle cart">
        {(items) => (
          <FlatList
            data={items}
            keyExtractor={(i) => i.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Notice
                icon="cart-outline"
                text="Your vehicle cart is empty."
                action="Browse vehicles"
                onAction={() => router.dismissTo(BUY_TAB)}
              />
            }
          />
        )}
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12, flexGrow: 1 },
  price: { fontSize: 16, fontWeight: "800" },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
});
