// Send PAN (required) and masked Aadhaar (optional) for the Verified tag.
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../../services/usedVehicles.service";
import { PrimaryButton, SectionTitle } from "../../partsOrders/ui";
import { useAction, useSeller } from "../hooks";
import { askForNotifications } from "../notifications";
import { Notice, QueryGate, Screen, toastError } from "../ui";
import { PhotoPicker } from "./photos";
import { ToggleRow } from "./SellerDetailsScreen";

function IdForm({ seller }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const [pan, setPan] = useState([]);
  const [aadhaar, setAadhaar] = useState([]);
  const [masked, setMasked] = useState(false);
  const [consent, setConsent] = useState(false);
  const send = useAction(
    () => used.sendSellerId({ pan: pan[0], aadhaar: aadhaar[0] }),
    {
      onSuccess: () => {
        askForNotifications();
        Toast.show({
          type: "success",
          text1: "ID sent",
          text2: "We'll show the result in Sell my vehicle.",
        });
        router.back();
      },
      onError: toastError,
    },
  );

  const submit = () => {
    const missing = !pan.length
      ? "Add a photo of your PAN card."
      : aadhaar.length && !masked
        ? "Make sure only the last 4 digits of your Aadhaar number can be seen, then turn on that switch."
        : !consent
          ? "Please allow us to check your ID."
          : null;
    if (missing) Alert.alert("Almost done", missing);
    else send.mutate();
  };

  if (["PENDING", "APPROVED"].includes(seller.idStatus))
    return (
      <Notice
        icon="shield-checkmark-outline"
        text={
          seller.idStatus === "PENDING"
            ? "We're checking your ID."
            : "Your ID is approved."
        }
      />
    );

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Text style={[styles.text, { color: c.text }]}>
        The name must be the same as your seller name: {seller.fullName}.
      </Text>

      <SectionTitle>PAN card</SectionTitle>
      <PhotoPicker photos={pan} onChange={setPan} />

      <SectionTitle>Aadhaar card (optional)</SectionTitle>
      <Text style={[styles.hint, { color: c.textSecondary }]}>
        Use a masked Aadhaar: the first 8 digits must be hidden. You can
        download one from the UIDAI website.
      </Text>
      <PhotoPicker photos={aadhaar} onChange={setAadhaar} />
      {aadhaar.length > 0 && (
        <ToggleRow
          title="Only the last 4 digits can be seen"
          value={masked}
          onChange={setMasked}
        />
      )}

      <SectionTitle>Your permission</SectionTitle>
      <ToggleRow
        title="Motor Konnect and VehicleHub may check my ID"
        text="Used only to verify you as a seller. Photos are stored encrypted, and buyers never see them."
        value={consent}
        onChange={setConsent}
      />
      <PrimaryButton
        title="Send for checking"
        loading={send.isPending}
        onPress={submit}
      />
    </ScrollView>
  );
}

export default function SellerIdScreen() {
  const query = useSeller();
  return (
    <Screen title="ID check">
      <QueryGate query={query} loginText="Log in to send your ID">
        {({ seller }) =>
          seller ? (
            <IdForm seller={seller} />
          ) : (
            <Notice
              icon="person-outline"
              text="Add your seller details first."
            />
          )
        }
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32, gap: 8 },
  text: { fontSize: 15, lineHeight: 21 },
  hint: { fontSize: 13, lineHeight: 19 },
});
