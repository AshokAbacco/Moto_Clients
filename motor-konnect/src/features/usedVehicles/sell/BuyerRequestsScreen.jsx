// Buy requests the seller received: accept (marks the vehicle sold) or decline.
import { useState } from "react";
import {
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../../services/usedVehicles.service";
import { formatPrice } from "../../gostore/utils/price";
import { Card, PrimaryButton, StatusPill } from "../../partsOrders/ui";
import { useAction, useBuyerRequests, usePullToRefresh } from "../hooks";
import {
  BottomSheet,
  dateText,
  Notice,
  QueryGate,
  Screen,
  toastError,
  VehicleRow,
} from "../ui";

const STATUS = {
  PENDING: ["New", "warn"],
  ACCEPTED: ["Accepted", "good"],
  REJECTED: ["Declined", "bad"],
  CANCELLED: ["Cancelled by buyer", "neutral"],
};

function DeclineSheet({ request, onClose, onSend, busy }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [reason, setReason] = useState("");
  return (
    <BottomSheet visible title="Decline this request?" onClose={onClose}>
      <TextInput
        value={reason}
        onChangeText={setReason}
        placeholder={`Reason for ${request.buyerName} (optional)`}
        placeholderTextColor={c.textSecondary}
        maxLength={300}
        style={[
          styles.input,
          { color: c.text, borderColor: c.border, backgroundColor: c.surface },
        ]}
      />
      <PrimaryButton
        title="Decline request"
        variant="danger"
        loading={busy}
        onPress={() => onSend(reason.trim())}
      />
    </BottomSheet>
  );
}

export default function BuyerRequestsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const query = useBuyerRequests();
  const pull = usePullToRefresh(query.refetch);
  const [declining, setDeclining] = useState(null);
  const answer = useAction(used.answerRequest, {
    onSuccess: (_, { accept }) => {
      setDeclining(null);
      Toast.show(
        accept
          ? {
              type: "success",
              text1: "Request accepted",
              text2: "The buyer can now see your phone number.",
            }
          : { type: "success", text1: "Request declined" },
      );
    },
    onError: (err) => {
      setDeclining(null); // a toast would be hidden behind the sheet
      toastError(err);
    },
  });

  const accept = (r) =>
    Alert.alert(
      `Accept ${formatPrice(r.offerPrice)}?`,
      "The vehicle is marked as sold, other requests are declined, and the buyer sees your phone number and address.",
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Accept",
          onPress: () => answer.mutate({ id: r.id, accept: true }),
        },
      ],
    );

  const renderItem = ({ item: r }) => {
    const v = r.vehicleListing || {};
    const [label, tone] = STATUS[r.status] || [r.status, "neutral"];
    const busy = answer.isPending && answer.variables?.id === r.id;
    return (
      <Card>
        <VehicleRow
          vehicle={{ ...v, title: v.title || "Vehicle" }}
          image={v.thumbnail || v.images?.[0]}
        >
          <Text style={[styles.offer, { color: c.text }]}>
            Offer: {formatPrice(r.offerPrice)}
          </Text>
          <Text style={[styles.small, { color: c.textSecondary }]}>
            {r.buyerName} · {dateText(r.createdAt)}
          </Text>
          <StatusPill text={label} tone={tone} />
        </VehicleRow>
        {!!r.message && (
          <Text style={[styles.message, { color: c.text }]}>{r.message}</Text>
        )}
        {["PENDING", "ACCEPTED"].includes(r.status) && (
          <PrimaryButton
            title={`Call ${r.buyerPhone}`}
            icon="call-outline"
            variant="outline"
            style={{ marginTop: 12 }}
            onPress={() =>
              Linking.openURL(`tel:${r.buyerPhone}`).catch(() =>
                Toast.show({ type: "info", text1: r.buyerPhone }),
              )
            }
          />
        )}
        {r.status === "PENDING" && (
          <View style={styles.actions}>
            <PrimaryButton
              title="Decline"
              variant="danger"
              style={{ flex: 1 }}
              disabled={busy}
              onPress={() => setDeclining(r)}
            />
            <PrimaryButton
              title="Accept"
              style={{ flex: 1 }}
              loading={busy && !declining}
              onPress={() => accept(r)}
            />
          </View>
        )}
      </Card>
    );
  };

  return (
    <Screen title="Requests from buyers">
      <QueryGate query={query} loginText="Log in to see requests from buyers">
        {(requests) => (
          <FlatList
            data={requests}
            keyExtractor={(r) => r.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                {...pull}
                tintColor={c.primary}
                colors={[c.primary]}
              />
            }
            ListEmptyComponent={
              <Notice
                icon="mail-open-outline"
                text="No buy requests yet. Buyers can also send you a chat message."
              />
            }
          />
        )}
      </QueryGate>
      {!!declining && (
        <DeclineSheet
          request={declining}
          busy={answer.isPending}
          onClose={() => setDeclining(null)}
          onSend={(reason) =>
            answer.mutate({ id: declining.id, accept: false, reason })
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12, flexGrow: 1 },
  offer: { fontSize: 15, fontWeight: "700" },
  small: { fontSize: 13, lineHeight: 18 },
  message: { fontSize: 14, lineHeight: 20, marginTop: 12 },
  actions: { flexDirection: "row", gap: 10, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 15,
    marginBottom: 12,
  },
});
