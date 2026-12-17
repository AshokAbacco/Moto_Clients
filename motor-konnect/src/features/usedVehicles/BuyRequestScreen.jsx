// Send a buy request with an offer price. No payment in the app: the buyer and
// the seller settle directly after the seller accepts.
import { useState } from "react";
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../hooks/useTheme";
import { useAuth } from "../../providers/AuthProvider";
import { usedVehiclesApi as used } from "../../services/usedVehicles.service";
import { formatPrice } from "../gostore/utils/price";
import { Card, Field, PrimaryButton } from "../partsOrders/ui";
import { useAction, useVehicleDetail } from "./hooks";
import { askForNotifications } from "./notifications";
import { Notice, QueryGate, Screen, toastError, VehicleRow } from "./ui";

function RequestForm({ vehicle: v }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState({
    buyerName: [user?.fullName, user?.lastName].filter(Boolean).join(" "),
    buyerPhone: String(user?.phone || "")
      .replace(/\D/g, "")
      .slice(-10),
    offerPrice: String(v.price || ""),
    message: "",
  });
  const [tried, setTried] = useState(false);
  const set = (key) => (text) => setForm((f) => ({ ...f, [key]: text }));

  const errors = {
    buyerName: form.buyerName.trim() ? null : "Enter your name",
    buyerPhone: /^[6-9]\d{9}$/.test(form.buyerPhone)
      ? null
      : "Enter a 10-digit mobile number",
    offerPrice: Number(form.offerPrice) > 0 ? null : "Enter your offer price",
  };
  const shown = tried ? errors : {};

  const send = useAction(
    () =>
      used.sendRequest({
        ...form,
        vehicleId: v.id,
        offerPrice: Number(form.offerPrice),
      }),
    {
      onSuccess: () => {
        askForNotifications();
        Toast.show({
          type: "success",
          text1: "Buy request sent",
          text2: "We'll tell you when the seller replies.",
        });
        router.replace("/used-vehicles/requests");
      },
      onError: toastError,
    },
  );

  const submit = () => {
    setTried(true);
    if (!Object.values(errors).some(Boolean)) send.mutate();
  };

  if (!v.live)
    return (
      <Notice
        icon="close-circle-outline"
        text="This vehicle is no longer on sale."
      />
    );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={{ marginBottom: 18 }}>
          <VehicleRow vehicle={v} image={v.thumbnail || v.images?.[0]}>
            <Text style={[styles.price, { color: c.text }]}>
              {formatPrice(v.price)}
            </Text>
          </VehicleRow>
        </Card>
        <Field
          label="Your offer price (₹)"
          value={form.offerPrice}
          onChangeText={(t) => set("offerPrice")(t.replace(/\D/g, ""))}
          keyboardType="number-pad"
          maxLength={10}
          error={shown.offerPrice}
        />
        <Field
          label="Your name"
          value={form.buyerName}
          onChangeText={set("buyerName")}
          maxLength={80}
          autoComplete="name"
          error={shown.buyerName}
        />
        <Field
          label="Mobile number"
          value={form.buyerPhone}
          onChangeText={(t) => set("buyerPhone")(t.replace(/\D/g, ""))}
          keyboardType="phone-pad"
          maxLength={10}
          error={shown.buyerPhone}
        />
        <Field
          label="Message to the seller (optional)"
          value={form.message}
          onChangeText={set("message")}
          placeholder="e.g. I can come to see it on Sunday"
          maxLength={500}
        />
        <Text style={[styles.info, { color: c.textSecondary }]}>
          The seller will see your name and mobile number. There is no payment
          in the app: pay the seller directly, only after you have seen the
          vehicle and its papers.
        </Text>
        <View style={{ marginTop: 16 }}>
          <PrimaryButton
            title="Send buy request"
            onPress={submit}
            loading={send.isPending}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function BuyRequestScreen() {
  const { id } = useLocalSearchParams();
  const query = useVehicleDetail(id);
  return (
    <Screen title="Buy request">
      <QueryGate query={query} loginText="Log in to send a buy request">
        {(vehicle) => <RequestForm vehicle={vehicle} />}
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16 },
  price: { fontSize: 16, fontWeight: "800" },
  info: { fontSize: 13, lineHeight: 19 },
});
