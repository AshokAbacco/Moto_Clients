// "Sell my vehicle": ID check status, the person's own listings and what they can do with them.
import {
  Alert,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../../services/usedVehicles.service";
import { formatPrice } from "../../gostore/utils/price";
import { Card, PrimaryButton } from "../../partsOrders/ui";
import {
  useAction,
  useMyVehicles,
  useSeller,
  usePullToRefresh,
} from "../hooks";
import {
  HeaderIcon,
  Loading,
  Notice,
  QueryGate,
  Screen,
  toastError,
  useOpenVehicle,
  VehicleRow,
  VehicleTag,
} from "../ui";

const formatPhone = (p) =>
  String(p || "").replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

function Start() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const steps = [
    ["call-outline", "Verify your phone with an OTP"],
    ["camera-outline", "Add photos, details and your price"],
    ["flash-outline", "Your vehicle goes live at once as Unverified"],
    [
      "shield-checkmark-outline",
      "Send your PAN and RC photo to get the Verified tag",
    ],
  ];
  return (
    <View style={styles.start}>
      <Text style={[styles.heading, { color: c.text }]}>How selling works</Text>
      {steps.map(([icon, text]) => (
        <View key={text} style={styles.step}>
          <Ionicons name={icon} size={22} color={c.primary} />
          <Text style={[styles.stepText, { color: c.text }]}>{text}</Text>
        </View>
      ))}
      <Text style={[styles.small, { color: c.textSecondary }]}>
        Buyers chat with you and send price offers. There is no payment in the
        app: the buyer pays you directly.
      </Text>
      <PrimaryButton
        title="Start selling"
        onPress={() => router.push("/used-vehicles/sell/details")}
      />
    </View>
  );
}

function IdCard({ seller, ready }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const [title, text, icon, bg, action] = {
    NOT_SUBMITTED: [
      "Get the Verified tag",
      "Send a photo of your PAN card. Our team checks your ID and your vehicle.",
      "shield-outline",
      c.warningSoft,
      "Send my ID",
    ],
    PENDING: [
      "We're checking your ID",
      "Your vehicle stays on sale as Unverified until then.",
      "time-outline",
      c.warningSoft,
    ],
    APPROVED: [
      "Your ID is approved",
      "Each vehicle gets the Verified tag after we check its details and RC.",
      "shield-checkmark-outline",
      c.successSoft,
    ],
    REJECTED: [
      "Your ID was not approved",
      seller.idRejectReason || "Please send it again.",
      "alert-circle-outline",
      c.dangerSoft,
      "Send my ID again",
    ],
  }[seller.idStatus];
  return (
    <View style={[styles.idCard, { backgroundColor: bg }]}>
      <View style={styles.step}>
        <Ionicons name={icon} size={22} color={c.text} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.idTitle, { color: c.text }]}>{title}</Text>
          <Text style={[styles.small, { color: c.text }]}>{text}</Text>
        </View>
      </View>
      {!!action && ready && (
        <PrimaryButton
          title={action}
          onPress={() => router.push("/used-vehicles/sell/id")}
        />
      )}
    </View>
  );
}

const OFF_SALE = {
  REJECTED: "Taken off sale",
  PENDING: "Waiting for approval",
};

function MyVehicle({ vehicle: v }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const openVehicle = useOpenVehicle();
  const done = (text1) => () => Toast.show({ type: "success", text1 });
  const sold = useAction(() => used.markSold(v.id), {
    onSuccess: done("Marked as sold"),
    onError: toastError,
  });
  const remove = useAction(() => used.deleteVehicle(v.id), {
    onSuccess: done("Vehicle deleted"),
    onError: toastError,
  });
  const busy = sold.isPending || remove.isPending;
  const isSold = v.status === "SOLD";

  const ask = (title, text, button, action, style) =>
    Alert.alert(title, text, [
      { text: "Cancel", style: "cancel" },
      { text: button, style, onPress: () => action.mutate() },
    ]);

  return (
    <Card>
      <Pressable
        disabled={!v.live && !isSold}
        onPress={() => openVehicle(v.id)}
        accessibilityRole="button"
        accessibilityLabel={`${v.title}, see how buyers see it`}
      >
        <VehicleRow vehicle={v}>
          <Text style={[styles.price, { color: c.text }]}>
            {formatPrice(v.price)}
          </Text>
          <VehicleTag vehicle={v} />
        </VehicleRow>
      </Pressable>

      {!!OFF_SALE[v.status] && (
        <View style={[styles.note, { backgroundColor: c.dangerSoft }]}>
          <Text style={[styles.small, { color: c.text }]}>
            <Text style={{ fontWeight: "700" }}>{OFF_SALE[v.status]}. </Text>
            {v.status === "REJECTED"
              ? `${v.rejectReason || ""} Edit the vehicle to send it again.`.trim()
              : "Our team checks your changes before it goes on sale again."}
          </Text>
        </View>
      )}
      {v.live && !v.verified && !v.hasRc && (
        <Text style={[styles.small, styles.gap, { color: c.textSecondary }]}>
          Add an RC photo to get the Verified tag.
        </Text>
      )}
      {v.pendingRequests > 0 && !isSold && (
        <PrimaryButton
          title={`${v.pendingRequests} new buy request${v.pendingRequests === 1 ? "" : "s"}`}
          icon="mail-open-outline"
          style={styles.gap}
          onPress={() => router.push("/used-vehicles/sell/requests")}
        />
      )}

      <View style={[styles.actions, styles.gap]}>
        {!isSold && (
          <PrimaryButton
            title="Edit"
            variant="outline"
            style={styles.action}
            disabled={busy}
            onPress={() =>
              router.push({
                pathname: "/used-vehicles/sell/form",
                params: { id: v.id },
              })
            }
          />
        )}
        {v.live && (
          <PrimaryButton
            title="Sold"
            variant="outline"
            style={styles.action}
            loading={sold.isPending}
            disabled={busy}
            onPress={() =>
              ask(
                "Mark as sold?",
                "Buyers won't see it on sale any more. This can't be undone.",
                "Mark as sold",
                sold,
              )
            }
          />
        )}
        <PrimaryButton
          title="Delete"
          variant="danger"
          style={styles.action}
          loading={remove.isPending}
          disabled={busy}
          onPress={() =>
            ask(
              "Delete this vehicle?",
              "Its photos and buy requests are deleted too. This can't be undone.",
              "Delete",
              remove,
              "destructive",
            )
          }
        />
      </View>
    </Card>
  );
}

function Selling({ info, reload }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const query = useMyVehicles();
  const pull = usePullToRefresh(() => Promise.all([query.refetch(), reload()]));
  const { seller, allowance, idCheckReady } = info;
  // Signs in on the website with this same account (link works once, for 2 minutes)
  const website = useAction(() => used.webLoginLink(), {
    onSuccess: ({ url }) => Linking.openURL(url),
    onError: toastError,
  });

  return (
    <>
      <FlatList
        data={query.data || []}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) => <MyVehicle vehicle={item} />}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            {...pull}
            tintColor={c.primary}
            colors={[c.primary]}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <Pressable
              onPress={() => router.push("/used-vehicles/sell/details")}
              accessibilityRole="button"
              accessibilityLabel="Edit my seller details"
              style={styles.step}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.idTitle, { color: c.text }]}>
                  {seller.fullName}
                </Text>
                <Text style={[styles.small, { color: c.textSecondary }]}>
                  {formatPhone(seller.phone)} · {seller.city}
                </Text>
              </View>
              <Ionicons
                name="create-outline"
                size={22}
                color={c.textSecondary}
              />
            </Pressable>
            <IdCard seller={seller} ready={idCheckReady} />
          </View>
        }
        ListEmptyComponent={
          query.isPending ? (
            <Loading />
          ) : query.isError ? (
            <Notice
              icon="cloud-offline-outline"
              text="Could not load your vehicles."
              action="Try again"
              onAction={() => query.refetch()}
            />
          ) : (
            <Notice
              icon="car-sport-outline"
              text="You have no vehicles for sale yet."
            />
          )
        }
      />
      <View
        style={[
          styles.footer,
          { backgroundColor: c.surface, borderTopColor: c.border },
        ]}
      >
        {allowance.canAdd ? (
          <PrimaryButton
            title="Add a vehicle"
            icon="add"
            onPress={() => router.push("/used-vehicles/sell/form")}
          />
        ) : (
          <Text style={[styles.limit, { color: c.textSecondary }]}>
            {allowance.moreOnWebsite
              ? `You have ${allowance.limit} unsold vehicles, the most the app allows. Add more on the VehicleHub website with this same account.`
              : `You can have up to ${allowance.limit} unsold vehicles until your ID is verified. Mark one as sold or delete one to add another.`}
          </Text>
        )}
        {allowance.limit != null && allowance.canAdd && (
          <Text style={[styles.count, { color: c.textSecondary }]}>
            {allowance.open} of {allowance.limit} unsold vehicles
            {allowance.verified ? "" : " · verify your ID for up to 25"}
          </Text>
        )}
        <PrimaryButton
          title={
            allowance.moreOnWebsite
              ? "Add more on VehicleHub"
              : "Open on VehicleHub website"
          }
          icon="open-outline"
          variant={allowance.moreOnWebsite ? undefined : "outline"}
          style={{ marginTop: 8 }}
          loading={website.isPending}
          onPress={() => website.mutate()}
        />
      </View>
    </>
  );
}

export default function SellScreen() {
  const router = useRouter();
  const query = useSeller();
  return (
    <Screen
      title="Sell my vehicle"
      right={
        query.data?.seller ? (
          <HeaderIcon
            icon="mail-open-outline"
            label="Requests from buyers"
            onPress={() => router.push("/used-vehicles/sell/requests")}
          />
        ) : null
      }
    >
      <QueryGate query={query} loginText="Log in to sell your vehicle">
        {(info) =>
          info.seller ? (
            <Selling info={info} reload={query.refetch} />
          ) : (
            <Start />
          )
        }
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  start: { padding: 20, gap: 18 },
  heading: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  step: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepText: { flex: 1, fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 19 },
  idCard: { borderRadius: 14, padding: 14, gap: 12 },
  idTitle: { fontSize: 15, fontWeight: "700" },
  list: { padding: 16, gap: 12, flexGrow: 1 },
  price: { fontSize: 16, fontWeight: "800" },
  note: { borderRadius: 10, padding: 10, marginTop: 12 },
  gap: { marginTop: 12 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, height: 44, paddingHorizontal: 8 },
  footer: { padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
  limit: { fontSize: 13, lineHeight: 19, textAlign: "center" },
  count: { fontSize: 12, textAlign: "center", marginTop: 6 },
});
