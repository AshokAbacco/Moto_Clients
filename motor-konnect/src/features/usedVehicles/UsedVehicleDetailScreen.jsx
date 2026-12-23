// One used vehicle: photos, details, chat, call, cart and buy request.
import { useState } from "react";
import {
  FlatList,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../services/usedVehicles.service";
import { formatPrice } from "../gostore/utils/price";
import { Card, Line, PrimaryButton, SectionTitle } from "../partsOrders/ui";
import { useAction, useRequireLogin, useVehicleDetail } from "./hooks";
import { askForNotifications } from "./notifications";
import {
  HeaderIcon,
  kmText,
  placeText,
  QueryGate,
  ReportSheet,
  Screen,
  toastError,
  VehiclePhoto,
  VehicleTag,
} from "./ui";

const ordinal = (n) =>
  ["", "1st", "2nd", "3rd"][n] || (n ? `${n}th` : null);

function Photos({ images }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const height = Math.min(Math.round(width * 0.7), 420);
  if (!images.length)
    return <VehiclePhoto style={{ width: "100%", height: 220 }} />;
  return (
    <View>
      <FlatList
        horizontal
        pagingEnabled
        data={images}
        keyExtractor={(uri, i) => `${i}-${uri}`}
        renderItem={({ item }) => (
          <VehiclePhoto uri={item} style={{ width, height }} />
        )}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) =>
          setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
        }
      />
      {images.length > 1 && (
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {index + 1} / {images.length}
          </Text>
        </View>
      )}
    </View>
  );
}

function VehicleDetail({ vehicle: v }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const requireLogin = useRequireLogin();

  const cart = useAction(
    () => (v.inCart ? used.removeFromCart(v.id) : used.addToCart(v.id)),
    {
      onSuccess: () =>
        Toast.show({
          type: "success",
          text1: v.inCart ? "Removed from cart" : "Added to cart",
        }),
      onError: toastError,
    },
  );
  const chat = useAction(() => used.startChat(v.id), {
    onSuccess: (conversation) => {
      askForNotifications();
      router.push({
        pathname: "/used-vehicles/chats/[id]",
        params: { id: conversation.id },
      });
    },
    onError: toastError,
  });

  const images = [...new Set([v.thumbnail, ...(v.images || [])])].filter(
    Boolean,
  );
  const status = v.myRequest?.status;
  const hasRequest = status === "PENDING" || status === "ACCEPTED";
  const specs = [
    ["Model year", v.year],
    ["Driven", kmText(v.kmDriven)],
    ["Fuel", v.fuelType],
    ["Gearbox", v.transmission],
    ["Owner", ordinal(Number(v.ownership))],
    ["Variant", v.variant],
    ["Colour", v.color],
    [
      "Registration no.",
      v.registrationNumber ||
        (v.hideRegistrationNumber ? "Hidden by seller" : null),
    ],
    ["Location", [v.location, placeText(v)].filter(Boolean).join(", ")],
  ].filter(([, value]) => value);

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Photos images={images} />
        <View style={styles.body}>
          <VehicleTag vehicle={v} />
          <Text style={[styles.title, { color: c.text }]}>{v.title}</Text>
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: c.text }]}>
              {formatPrice(v.price)}
            </Text>
            {v.negotiable && (
              <Text style={[styles.muted, { color: c.success }]}>
                Negotiable
              </Text>
            )}
          </View>

          {v.live && (
            <View
              style={[
                styles.note,
                { backgroundColor: v.verified ? c.successSoft : c.warningSoft },
              ]}
            >
              <Text style={[styles.noteText, { color: c.text }]}>
                {v.verified
                  ? "Our team has checked this vehicle's details."
                  : "Our team hasn't checked this vehicle yet. Inspect it and its papers yourself."}{" "}
                Never pay in advance.
              </Text>
            </View>
          )}

          {v.live && v.canChat && (
            <View style={styles.pair}>
              <PrimaryButton
                title="Chat with seller"
                icon="chatbubble-ellipses-outline"
                variant="outline"
                style={{ flex: 1 }}
                loading={chat.isPending}
                onPress={() => requireLogin(() => chat.mutate())}
              />
              {!!v.mobileNumber && (
                <PrimaryButton
                  title="Call"
                  icon="call-outline"
                  variant="outline"
                  onPress={() =>
                    Linking.openURL(`tel:${v.mobileNumber}`).catch(() =>
                      Toast.show({ type: "info", text1: v.mobileNumber }),
                    )
                  }
                />
              )}
            </View>
          )}
          {v.live && v.hidePhone && !v.isMine && (
            <Text style={[styles.muted, { color: c.textSecondary }]}>
              The seller shares their phone number after accepting your buy
              request.
            </Text>
          )}

          <SectionTitle>Details</SectionTitle>
          <Card>
            {specs.map(([label, value]) => (
              <Line key={label} label={label} value={String(value)} />
            ))}
          </Card>

          {!!v.description && (
            <>
              <SectionTitle>About this vehicle</SectionTitle>
              <Card>
                <Text style={[styles.text, { color: c.text }]}>
                  {v.description}
                </Text>
              </Card>
            </>
          )}

          <SectionTitle>Seller</SectionTitle>
          <Card style={styles.seller}>
            <Ionicons name="storefront-outline" size={22} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.sellerName, { color: c.text }]}>
                {v.sellerBusinessName || v.sellerName || "Seller"}
              </Text>
              {!!placeText(v) && (
                <Text style={[styles.muted, { color: c.textSecondary }]}>
                  {placeText(v)}
                </Text>
              )}
            </View>
          </Card>
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { backgroundColor: c.surface, borderTopColor: c.border },
        ]}
      >
        {v.isMine ? (
          <PrimaryButton
            title="Manage my vehicle"
            style={{ flex: 1 }}
            onPress={() => router.push("/used-vehicles/sell")}
          />
        ) : hasRequest ? (
          <PrimaryButton
            title={
              status === "ACCEPTED"
                ? "Request accepted: see contact"
                : "View my buy request"
            }
            style={{ flex: 1 }}
            onPress={() => router.push("/used-vehicles/requests")}
          />
        ) : v.live ? (
          <>
            <PrimaryButton
              title={v.inCart ? "In cart" : "Add to cart"}
              icon={v.inCart ? "checkmark" : "cart-outline"}
              variant="outline"
              style={{ flex: 1 }}
              loading={cart.isPending}
              onPress={() => requireLogin(() => cart.mutate())}
            />
            <PrimaryButton
              title="Buy request"
              style={{ flex: 1 }}
              onPress={() =>
                requireLogin(() =>
                  router.push({
                    pathname: "/used-vehicles/request/[id]",
                    params: { id: v.id },
                  }),
                )
              }
            />
          </>
        ) : (
          <Text style={[styles.soldText, { color: c.textSecondary }]}>
            {v.status === "SOLD"
              ? "This vehicle has been sold."
              : "This vehicle is not on sale."}
          </Text>
        )}
      </View>
    </>
  );
}

export default function UsedVehicleDetailScreen() {
  const { id } = useLocalSearchParams();
  const requireLogin = useRequireLogin();
  const query = useVehicleDetail(id);
  const [reporting, setReporting] = useState(false);

  return (
    <Screen
      title={query.data?.brand || "Vehicle"}
      right={
        query.data && !query.data.isMine ? (
          <HeaderIcon
            icon="flag-outline"
            label="Report this vehicle"
            onPress={() => requireLogin(() => setReporting(true))}
          />
        ) : null
      }
    >
      <QueryGate query={query}>
        {(vehicle) => <VehicleDetail vehicle={vehicle} />}
      </QueryGate>
      <ReportSheet
        kind="vehicle"
        visible={reporting}
        onClose={() => setReporting(false)}
        send={(body) => used.reportVehicle(id, body)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 10 },
  title: { fontSize: 21, fontWeight: "700", letterSpacing: -0.3 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  price: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  muted: { fontSize: 13, lineHeight: 18 },
  note: { borderRadius: 12, padding: 12 },
  noteText: { fontSize: 13, lineHeight: 19 },
  pair: { flexDirection: "row", gap: 10 },
  text: { fontSize: 14, lineHeight: 21 },
  seller: { flexDirection: "row", alignItems: "center", gap: 12 },
  sellerName: { fontSize: 15, fontWeight: "700" },
  counter: {
    position: "absolute",
    right: 12,
    bottom: 12,
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  counterText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  soldText: { flex: 1, textAlign: "center", fontSize: 15, paddingVertical: 12 },
});
