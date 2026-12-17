// Seller's name, place, WhatsApp and phone. A new phone number needs an OTP.
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../hooks/useTheme";
import { useAuth } from "../../../providers/AuthProvider";
import { usedVehiclesApi as used } from "../../../services/usedVehicles.service";
import { Field, PrimaryButton } from "../../partsOrders/ui";
import { useAction, useSeller } from "../hooks";
import { QueryGate, Screen, toastError } from "../ui";

const ten = (phone) =>
  String(phone || "")
    .replace(/\D/g, "")
    .slice(-10);
const isMobile = (phone) => /^[6-9]\d{9}$/.test(phone);

export function ToggleRow({ title, text, value, onChange }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.toggleTitle, { color: c.text }]}>{title}</Text>
        {!!text && (
          <Text style={[styles.hint, { color: c.textSecondary }]}>{text}</Text>
        )}
      </View>
      {/* Fixed width: iOS resizes the switch late, which would cut off the text */}
      <View style={styles.switchBox}>
        <Switch
          value={value}
          onValueChange={onChange}
          accessibilityLabel={title}
          trackColor={{ true: c.primary }}
          style={{ alignSelf: "flex-end" }}
        />
      </View>
    </View>
  );
}

function DetailsForm({ seller }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { user } = useAuth();
  const savedPhone = ten(seller?.phone);
  const [form, setForm] = useState({
    fullName:
      seller?.fullName ||
      [user?.fullName, user?.lastName].filter(Boolean).join(" "),
    phone: savedPhone || ten(user?.phone),
    city: seller?.city || "",
    state: seller?.state || "",
    whatsapp: ten(seller?.whatsapp),
    sameWhatsapp: !seller || seller.whatsapp === seller.phone,
    otp: "",
  });
  const [sentTo, setSentTo] = useState(null); // number the OTP went to
  const [wait, setWait] = useState(0);
  const [tried, setTried] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const number = (key) => (text) => set(key)(text.replace(/\D/g, ""));

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const needsOtp = form.phone !== savedPhone;
  const nameLocked = ["PENDING", "APPROVED"].includes(seller?.idStatus);
  const errors = {
    fullName: form.fullName.trim() ? null : "Enter your name",
    phone: !isMobile(form.phone)
      ? "Enter a 10-digit mobile number"
      : needsOtp && sentTo !== form.phone
        ? "Tap Send OTP to verify this number"
        : null,
    otp: needsOtp && form.otp.length !== 6 ? "Enter the 6-digit OTP" : null,
    city: form.city.trim() ? null : "Enter your city",
    state: form.state.trim() ? null : "Enter your state",
    whatsapp:
      form.sameWhatsapp || !form.whatsapp || isMobile(form.whatsapp)
        ? null
        : "Enter a 10-digit mobile number",
  };
  const shown = tried ? errors : {};

  const sendOtp = useAction(() => used.sendSellerOtp(form.phone), {
    onSuccess: () => {
      setSentTo(form.phone);
      set("otp")("");
      setWait(60);
      Toast.show({ type: "success", text1: "OTP sent" });
    },
    onError: toastError,
  });
  const save = useAction(
    () =>
      used.saveSeller({
        fullName: form.fullName.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        whatsapp: form.sameWhatsapp ? form.phone : form.whatsapp,
        ...(needsOtp && { phone: form.phone, otp: form.otp }),
      }),
    {
      onSuccess: () => {
        Toast.show({ type: "success", text1: "Details saved" });
        // First time: go straight on to the vehicle, with My vehicles behind it
        if (seller) router.back();
        else router.replace("/used-vehicles/sell/form");
      },
      onError: toastError,
    },
  );
  const submit = () => {
    setTried(true);
    if (!Object.values(errors).some(Boolean)) save.mutate();
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Field
          label={
            nameLocked
              ? "Name (can't be changed after the ID check)"
              : "Your name, as on your PAN card"
          }
          value={form.fullName}
          onChangeText={set("fullName")}
          autoCorrect={false}
          editable={!nameLocked}
          maxLength={80}
          autoComplete="name"
          error={shown.fullName}
        />
        <Field
          label="Mobile number"
          value={form.phone}
          onChangeText={number("phone")}
          keyboardType="phone-pad"
          maxLength={10}
          error={shown.phone}
        />
        {needsOtp && (
          <View style={styles.otp}>
            <PrimaryButton
              title={
                wait
                  ? `Send again in ${wait}s`
                  : sentTo === form.phone
                    ? "Send OTP again"
                    : "Send OTP"
              }
              variant="outline"
              disabled={!isMobile(form.phone) || wait > 0}
              loading={sendOtp.isPending}
              onPress={() => sendOtp.mutate()}
            />
            {sentTo === form.phone && (
              <Field
                label={`OTP sent to ${form.phone}`}
                value={form.otp}
                onChangeText={number("otp")}
                keyboardType="number-pad"
                maxLength={6}
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                error={shown.otp}
              />
            )}
          </View>
        )}
        <ToggleRow
          title="This number is also my WhatsApp"
          value={form.sameWhatsapp}
          onChange={set("sameWhatsapp")}
        />
        {!form.sameWhatsapp && (
          <Field
            label="WhatsApp number (optional)"
            value={form.whatsapp}
            onChangeText={number("whatsapp")}
            keyboardType="phone-pad"
            maxLength={10}
            error={shown.whatsapp}
          />
        )}
        <Field
          label="City"
          value={form.city}
          onChangeText={set("city")}
          autoCorrect={false}
          maxLength={60}
          error={shown.city}
        />
        <Field
          label="State"
          value={form.state}
          onChangeText={set("state")}
          autoCorrect={false}
          maxLength={60}
          error={shown.state}
        />
        <Text style={[styles.hint, { color: c.textSecondary }]}>
          Logged-in buyers can see your number on your vehicle, unless you hide
          it when you add the vehicle.
        </Text>
        <PrimaryButton
          title={seller ? "Save" : "Save and add my vehicle"}
          style={{ marginTop: 16 }}
          loading={save.isPending}
          onPress={submit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function SellerDetailsScreen() {
  const query = useSeller();
  return (
    <Screen title="Seller details">
      <QueryGate query={query} loginText="Log in to sell your vehicle">
        {({ seller }) => <DetailsForm seller={seller} />}
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32 },
  otp: { gap: 12, marginBottom: 12 },
  hint: { fontSize: 13, lineHeight: 19 },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    marginBottom: 12,
  },
  switchBox: { width: 64 },
  toggleTitle: { fontSize: 15, fontWeight: "600" },
});
