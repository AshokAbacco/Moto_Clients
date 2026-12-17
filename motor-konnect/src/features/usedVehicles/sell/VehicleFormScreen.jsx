// Add or edit a vehicle for sale.
import { useState } from "react";
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../../services/usedVehicles.service";
import { Field, PrimaryButton, SectionTitle } from "../../partsOrders/ui";
import { ROOT, useAction, useMyVehicle, useSeller } from "../hooks";
import { askForNotifications } from "../notifications";
import { Notice, QueryGate, Screen, toastError } from "../ui";
import { Chip } from "../UsedVehiclesScreen";
import { PhotoPicker } from "./photos";
import { ToggleRow } from "./SellerDetailsScreen";

// Same choices as the website's Add Vehicle form; the server only accepts these
const TYPES = [
  "Car",
  "Bike",
  "Scooter",
  "Truck",
  "Bus",
  "Auto",
  "Tractor",
  "Commercial Vehicle",
];
const FUELS = ["Petrol", "Diesel", "CNG", "Electric", "Hybrid"];
const GEARBOXES = ["Manual", "Automatic"];
const OWNERS = [
  ["1", "1st owner"],
  ["2", "2nd owner"],
  ["3", "3rd owner"],
  ["4", "4 or more"],
];
const MAX_PHOTOS = 10;

function Choice({ label, options, value, onChange, error }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[styles.label, { color: c.textSecondary }]}>{label}</Text>
      <View style={styles.wrap}>
        {options.map((o) => {
          const [key, text] = Array.isArray(o) ? o : [o, o];
          return (
            <Chip
              key={key}
              label={text}
              selected={value === key}
              onPress={() => onChange(key)}
            />
          );
        })}
      </View>
      {!!error && (
        <Text style={[styles.error, { color: c.danger }]}>{error}</Text>
      )}
    </View>
  );
}

const text = (v) => (v === null || v === undefined ? "" : String(v));

function VehicleForm({ vehicle: v, seller }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const client = useQueryClient();
  const [form, setForm] = useState({
    category: text(v?.category),
    brand: text(v?.brand),
    model: text(v?.model),
    variant: text(v?.variant),
    year: text(v?.year),
    price: v?.price ? String(Math.round(v.price)) : "",
    negotiable: v ? Boolean(v.negotiable) : true,
    kmDriven: text(v?.kmDriven),
    fuelType: text(v?.fuelType),
    transmission: text(v?.transmission),
    ownership: v?.ownership ? String(Math.min(v.ownership, 4)) : "",
    color: text(v?.color),
    registrationNumber: text(v?.registrationNumber),
    area: text(v?.area),
    city: text(v ? v.city : seller.city),
    state: text(v ? v.state : seller.state),
    pincode: text(v?.pincode),
    description: text(v?.description),
    hidePhone: Boolean(v?.hidePhone),
    hideLocation: Boolean(v?.hideLocation),
    hideRegistrationNumber: Boolean(v?.hideRegistrationNumber),
  });
  const [photos, setPhotos] = useState(v?.images || []);
  const [rc, setRc] = useState([]);
  const [tried, setTried] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const field = (key, label, props = {}) => ({
    label,
    value: form[key],
    onChangeText: set(key),
    error: tried ? errors[key] : null,
    ...props,
  });
  const digits = (key, label, maxLength) =>
    field(key, label, {
      onChangeText: (t) => set(key)(t.replace(/\D/g, "")),
      keyboardType: "number-pad",
      maxLength,
    });

  const year = Number(form.year);
  const need = (key, message) => (form[key].trim() ? null : message);
  const errors = {
    photos: photos.length ? null : "Add at least one photo",
    category: need("category", "Choose the type"),
    brand: need("brand", "Enter the brand"),
    model: need("model", "Enter the model"),
    year:
      year >= 1950 && year <= new Date().getFullYear() + 1
        ? null
        : "Enter a valid year",
    price: Number(form.price) >= 1000 ? null : "Enter your price",
    kmDriven: need("kmDriven", "Enter the km driven"),
    fuelType: need("fuelType", "Choose the fuel"),
    transmission: need("transmission", "Choose the gearbox"),
    ownership: need("ownership", "Choose the number of owners"),
    registrationNumber: need(
      "registrationNumber",
      "Enter the registration number",
    ),
    city: need("city", "Enter the city"),
    state: need("state", "Enter the state"),
  };
  const missing = Object.values(errors).filter(Boolean);

  const save = useAction(
    () => used.saveVehicle({ id: v?.id, fields: form, photos, rc: rc[0] }),
    {
      onSuccess: () => {
        askForNotifications();
        Toast.show(
          v
            ? { type: "success", text1: "Vehicle saved" }
            : {
                type: "success",
                text1: "Your vehicle is live",
                text2: "It shows as Unverified until our team checks it.",
              },
        );
        router.dismissTo("/used-vehicles/sell");
      },
      onError: (err) => {
        toastError(err);
        // It may have been saved even though the answer got lost
        client.invalidateQueries({ queryKey: [ROOT] });
      },
    },
  );
  const submit = () => {
    setTried(true);
    if (missing.length)
      Toast.show({
        type: "error",
        text1: missing[0],
        text2:
          missing.length > 1 ? "Check the fields marked in red." : undefined,
      });
    else save.mutate();
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        pointerEvents={save.isPending ? "none" : "auto"}
      >
        <SectionTitle>
          Photos ({photos.length}/{MAX_PHOTOS})
        </SectionTitle>
        <PhotoPicker
          photos={photos}
          onChange={setPhotos}
          max={MAX_PHOTOS}
          showCover
          error={tried ? errors.photos : null}
        />

        <SectionTitle>Vehicle</SectionTitle>
        <Choice
          label="Type"
          options={TYPES}
          value={form.category}
          onChange={set("category")}
          error={tried && errors.category}
        />
        <Field
          {...field("brand", "Brand", {
            placeholder: "e.g. Maruti",
            autoCorrect: false,
            maxLength: 40,
          })}
        />
        <Field
          {...field("model", "Model", {
            placeholder: "e.g. Swift",
            autoCorrect: false,
            maxLength: 60,
          })}
        />
        <Field
          {...field("variant", "Variant (optional)", {
            placeholder: "e.g. VXI",
            autoCorrect: false,
            maxLength: 60,
          })}
        />
        <View style={styles.pair}>
          <Field {...digits("year", "Model year", 4)} style={{ flex: 1 }} />
          <Field {...digits("kmDriven", "Km driven", 7)} style={{ flex: 1 }} />
        </View>
        <Choice
          label="Fuel"
          options={FUELS}
          value={form.fuelType}
          onChange={set("fuelType")}
          error={tried && errors.fuelType}
        />
        <Choice
          label="Gearbox"
          options={GEARBOXES}
          value={form.transmission}
          onChange={set("transmission")}
          error={tried && errors.transmission}
        />
        <Choice
          label="Owner"
          options={OWNERS}
          value={form.ownership}
          onChange={set("ownership")}
          error={tried && errors.ownership}
        />
        <Field {...field("color", "Colour (optional)", { maxLength: 30 })} />
        <Field
          {...field("registrationNumber", "Registration number", {
            placeholder: "e.g. MH12AB1234",
            autoCapitalize: "characters",
            autoCorrect: false,
            maxLength: 20,
          })}
        />

        <SectionTitle>Price</SectionTitle>
        <Field {...digits("price", "Your price (₹)", 9)} />
        <ToggleRow
          title="Price is negotiable"
          value={form.negotiable}
          onChange={set("negotiable")}
        />

        <SectionTitle>Where is the vehicle?</SectionTitle>
        <Field
          {...field("area", "Area or address (optional)", {
            autoCorrect: false,
            maxLength: 120,
          })}
        />
        <View style={styles.pair}>
          <Field
            {...field("city", "City", { autoCorrect: false, maxLength: 60 })}
            style={{ flex: 1 }}
          />
          <Field
            {...field("state", "State", { autoCorrect: false, maxLength: 60 })}
            style={{ flex: 1 }}
          />
        </View>
        <Field {...digits("pincode", "PIN code (optional)", 6)} />

        <SectionTitle>About the vehicle</SectionTitle>
        <Field
          {...field("description", "Condition, service, accidents (optional)", {
            maxLength: 2000,
            multiline: true,
          })}
        />

        <SectionTitle>RC photo, for the Verified tag</SectionTitle>
        <Text style={[styles.hint, { color: c.textSecondary }]}>
          {v?.hasRc && !rc.length
            ? "Your RC photo is saved. Add a new one only to replace it."
            : "Buyers never see it. You can also add it later."}
        </Text>
        <View style={{ height: 10 }} />
        <PhotoPicker photos={rc} onChange={setRc} />

        <SectionTitle>Hide from buyers</SectionTitle>
        <ToggleRow
          title="Phone and WhatsApp"
          text="Buyers chat with you. Shared only when you accept a buy request."
          value={form.hidePhone}
          onChange={set("hidePhone")}
        />
        <ToggleRow
          title="Exact location"
          text="Buyers see only the city and state."
          value={form.hideLocation}
          onChange={set("hideLocation")}
        />
        <ToggleRow
          title="Registration number"
          value={form.hideRegistrationNumber}
          onChange={set("hideRegistrationNumber")}
        />

        {["AVAILABLE", "APPROVED"].includes(v?.status) && (
          <Text style={[styles.hint, { color: c.textSecondary }]}>
            If you change the vehicle&apos;s details or photos, it shows as
            Unverified until our team checks it again. Changing only the price
            or what you hide doesn&apos;t affect the tag.
          </Text>
        )}
      </ScrollView>
      <View
        style={[
          styles.footer,
          { backgroundColor: c.surface, borderTopColor: c.border },
        ]}
      >
        {save.isPending && (
          <Text style={[styles.uploading, { color: c.textSecondary }]}>
            Uploading your photos. Please keep this screen open.
          </Text>
        )}
        <PrimaryButton
          title={v ? "Save changes" : "Put on sale"}
          loading={save.isPending}
          onPress={submit}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function EditForm({ id, seller }) {
  const query = useMyVehicle(id);
  return (
    <QueryGate query={query}>
      {(vehicle) => <VehicleForm key={id} vehicle={vehicle} seller={seller} />}
    </QueryGate>
  );
}

export default function VehicleFormScreen() {
  const { id } = useLocalSearchParams();
  const query = useSeller();
  return (
    <Screen title={id ? "Edit vehicle" : "Add a vehicle"}>
      <QueryGate query={query} loginText="Log in to sell your vehicle">
        {({ seller }) =>
          !seller ? (
            <Notice
              icon="person-outline"
              text="Add your seller details first."
            />
          ) : id ? (
            <EditForm id={id} seller={seller} />
          ) : (
            <VehicleForm seller={seller} />
          )
        }
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingTop: 0, paddingBottom: 24 },
  label: { fontSize: 12, fontWeight: "600", marginBottom: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pair: { flexDirection: "row", gap: 12 },
  hint: { fontSize: 13, lineHeight: 19 },
  error: { fontSize: 12, marginTop: 6 },
  footer: { padding: 12, gap: 8, borderTopWidth: StyleSheet.hairlineWidth },
  uploading: { fontSize: 13, textAlign: "center" },
});
