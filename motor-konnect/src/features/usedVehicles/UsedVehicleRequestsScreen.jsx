// "My vehicle requests": Pending / Accepted / Rejected / Cancelled.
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
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../services/usedVehicles.service";
import { formatPrice } from "../gostore/utils/price";
import { Card, PrimaryButton, StatusPill } from "../partsOrders/ui";
import { BUY_TAB, useAction, useMyRequests } from "./hooks";
import {
  dateText,
  Notice,
  QueryGate,
  Screen,
  toastError,
  useOpenVehicle,
  VehicleRow,
} from "./ui";

const STATUS = {
  PENDING: ["Pending", "warn"],
  ACCEPTED: ["Accepted", "good"],
  REJECTED: ["Rejected", "bad"],
  CANCELLED: ["Cancelled", "neutral"],
};

const open = (url, fallback) =>
  Linking.openURL(url).catch(() =>
    Toast.show({ type: "info", text1: fallback }),
  );

function SellerContact({ contact }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const whatsapp = String(contact.whatsapp || "").replace(/\D/g, "");
  return (
    <View style={[styles.contact, { backgroundColor: c.successSoft }]}>
      <Text style={[styles.contactTitle, { color: c.text }]}>
        {contact.name}
      </Text>
      {!!contact.address && (
        <Text style={[styles.small, { color: c.text }]}>{contact.address}</Text>
      )}
      {!!contact.phone && (
        <Text selectable style={[styles.small, { color: c.text }]}>
          {contact.phone}
        </Text>
      )}
      <View style={styles.actions}>
        {!!contact.phone && (
          <PrimaryButton
            title="Call seller"
            icon="call-outline"
            style={{ flex: 1 }}
            onPress={() => open(`tel:${contact.phone}`, contact.phone)}
          />
        )}
        {!!whatsapp && (
          <PrimaryButton
            title="WhatsApp"
            icon="logo-whatsapp"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() =>
              open(
                `https://wa.me/${whatsapp.length === 10 ? `91${whatsapp}` : whatsapp}`,
                contact.whatsapp,
              )
            }
          />
        )}
      </View>
    </View>
  );
}

export default function UsedVehicleRequestsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const openVehicle = useOpenVehicle();
  const query = useMyRequests();
  const cancel = useAction(used.cancelRequest, {
    onSuccess: () =>
      Toast.show({ type: "success", text1: "Request cancelled" }),
    onError: toastError,
  });

  const confirmCancel = (id) =>
    Alert.alert("Cancel this request?", "The seller will be told.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel request",
        style: "destructive",
        onPress: () => cancel.mutate(id),
      },
    ]);

  const renderItem = ({ item: r }) => {
    const v = r.vehicleListing || r.vehicle || {};
    const [label, tone] = STATUS[r.status] || [r.status, "neutral"];
    return (
      <Card>
        <Pressable
          onPress={() => v.id && openVehicle(v.id)}
          accessibilityRole="button"
        >
          <VehicleRow
            vehicle={{ ...v, title: v.title || "Vehicle" }}
            image={v.thumbnail || v.images?.[0]}
          >
            <Text style={[styles.offer, { color: c.text }]}>
              Your offer: {formatPrice(r.offerPrice)}
            </Text>
            <Text style={[styles.small, { color: c.textSecondary }]}>
              Sent {dateText(r.createdAt)}
            </Text>
            <StatusPill text={label} tone={tone} />
          </VehicleRow>
        </Pressable>
        {r.status === "ACCEPTED" && r.sellerContact && (
          <SellerContact contact={r.sellerContact} />
        )}
        {r.status === "REJECTED" && !!r.rejectReason && (
          <Text style={[styles.reason, { color: c.text }]}>
            Reason: {r.rejectReason}
          </Text>
        )}
        {r.status === "PENDING" && (
          <PrimaryButton
            title="Cancel request"
            variant="danger"
            style={{ marginTop: 12 }}
            loading={cancel.isPending && cancel.variables === r.id}
            onPress={() => confirmCancel(r.id)}
          />
        )}
      </Card>
    );
  };

  return (
    <Screen title="My vehicle requests">
      <QueryGate query={query} loginText="Log in to see your buy requests">
        {(requests) => (
          <FlatList
            data={requests}
            keyExtractor={(r) => r.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={() => query.refetch()}
                tintColor={c.primary}
                colors={[c.primary]}
              />
            }
            ListEmptyComponent={
              <Notice
                icon="document-text-outline"
                text="You haven't sent any buy requests yet."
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
  offer: { fontSize: 14, fontWeight: "600" },
  small: { fontSize: 13, lineHeight: 18 },
  reason: { fontSize: 14, marginTop: 10 },
  contact: { borderRadius: 12, padding: 12, marginTop: 12, gap: 2 },
  contactTitle: { fontSize: 15, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 10, marginTop: 10 },
});
