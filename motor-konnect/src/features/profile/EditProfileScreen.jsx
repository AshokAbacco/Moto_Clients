// app/edit-profile.jsx
import { useContext, useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Alert,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { AuthContext } from "../../providers/AuthProvider";
import { useTheme } from "../../hooks/useTheme";
import { apiErrorMessage } from "../../services/apiClient.js";
import { uploadProfileImage } from "../../services/profileImage.service";
import { safeBack } from "../../utils/navigation";
import ScreenHeader from "../../components/common/ScreenHeader";
import profileService from "./profile.service";

// "+91 98450 12345" / "919845012345" → "9845012345"
const tenDigits = (phone) =>
  String(phone || "")
    .replace(/\D/g, "")
    .slice(-10);
const isMobile = (ten) => /^[6-9]\d{9}$/.test(ten);

// ─────────────────────────────────────────────────────────
// Field — defined OUTSIDE component so it never remounts
// ─────────────────────────────────────────────────────────
const Field = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  icon,
  multiline = false,
  editable = true,
  maxLength,
  textContentType,
  autoComplete,
  theme,
}) => (
  <View style={[styles.fieldWrap, { borderBottomColor: theme.colors.border }]}>
    <View style={styles.fieldLabelRow}>
      {icon && (
        <Ionicons
          name={icon}
          size={13}
          color={theme.colors.textSecondary}
          style={{ marginRight: 5 }}
        />
      )}
      <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
      {/* Lock badge for read-only fields */}
      {!editable && (
        <Ionicons
          name="lock-closed-outline"
          size={11}
          color={theme.colors.textSecondary + "80"}
          style={{ marginLeft: 4 }}
        />
      )}
    </View>
    <TextInput
      style={[
        styles.input,
        {
          color: editable ? theme.colors.text : theme.colors.textSecondary,
          borderColor: editable ? theme.colors.border : "transparent",
          backgroundColor: editable
            ? theme.colors.inputBackground || theme.colors.surface || "#F6F7F9"
            : theme.colors.border + "30",
        },
        multiline && { height: 80, textAlignVertical: "top" },
      ]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder || `Enter ${label.toLowerCase()}`}
      placeholderTextColor={theme.colors.textSecondary + "80"}
      keyboardType={keyboardType}
      multiline={multiline}
      maxLength={maxLength}
      textContentType={textContentType}
      autoComplete={autoComplete}
      autoCorrect={false}
      autoCapitalize="none"
      editable={editable}
    />
  </View>
);

const SectionCard = ({ title, icon, children, theme }) => (
  <View style={styles.sectionWrap}>
    <View style={styles.sectionHeader}>
      <Ionicons
        name={icon}
        size={15}
        color={theme.colors.primary}
        style={{ marginRight: 6 }}
      />
      <Text
        style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}
      >
        {title.toUpperCase()}
      </Text>
    </View>
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card || theme.colors.surface || "#fff",
          borderColor: theme.colors.border,
        },
      ]}
    >
      {children}
    </View>
  </View>
);

// ─────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────
export default function EditProfileScreen() {
  const {
    user,
    updateProfile,
    fetchProfile,
    updateVehicle,
    avatarUrl,
    setAvatarUrl,
  } = useContext(AuthContext);
  const { theme } = useTheme();
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [selectedVehicleIndex, setSelectedVehicleIndex] = useState(0);
  // New photo picked on this screen (not uploaded yet)
  const [pickedImage, setPickedImage] = useState(null);
  // What the avatar circle shows: the new pick, else the saved photo
  const profileImage = pickedImage?.uri || avatarUrl;

  const vehicles = user?.vehicles || [];
  const selectedVehicle = vehicles[selectedVehicleIndex] || null;

  // ── Personal ──────────────────────────────────────────
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [dob, setDob] = useState(user?.dob || "");

  // ── Phone (a new number is saved only after its OTP) ──
  const savedPhone = tenDigits(user?.phone);
  const [phone, setPhone] = useState(savedPhone);
  const [otp, setOtp] = useState("");
  const [sentTo, setSentTo] = useState(null); // number the OTP went to
  const [wait, setWait] = useState(0); // seconds before "Send again"
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const phoneChanged = phone !== savedPhone;

  useEffect(() => {
    setPhone(savedPhone);
    setOtp("");
    setSentTo(null);
  }, [savedPhone]);

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const sendPhoneOtp = async () => {
    if (!isMobile(phone)) {
      Alert.alert("Check number", "Enter a valid 10-digit mobile number.");
      return;
    }
    setSendingOtp(true);
    try {
      await profileService.sendPhoneOtp(phone);
      setSentTo(phone);
      setOtp("");
      setWait(60);
    } catch (err) {
      Alert.alert(
        "OTP not sent",
        apiErrorMessage(err, "Couldn't send the OTP. Please try again."),
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyPhone = async () => {
    if (otp.length !== 6) {
      Alert.alert("Enter OTP", "Enter the 6-digit OTP sent to your number.");
      return;
    }
    setVerifying(true);
    try {
      await profileService.changePhone(phone, otp);
      await fetchProfile(); // shows the new number everywhere
      setOtp("");
      setSentTo(null);
      setWait(0);
      Alert.alert("Number updated", "Your mobile number is verified and saved.");
    } catch (err) {
      Alert.alert(
        "Not verified",
        apiErrorMessage(err, "Couldn't verify the OTP. Please try again."),
      );
    } finally {
      setVerifying(false);
    }
  };

  // ── Address ───────────────────────────────────────────
  const [street, setStreet] = useState(user?.address?.street || "");
  const [city, setCity] = useState(user?.address?.city || "");
  const [state, setState] = useState(user?.address?.state || "");
  const [postalCode, setPostalCode] = useState(user?.address?.postalCode || "");
  const [country, setCountry] = useState(user?.address?.country || "");

  // Fill the form when the profile arrives (it may load after this screen opens)
  useEffect(() => {
    if (!user) return;
    setName(user.name || "");
    setEmail(user.email || "");
    setDob(user.dob || "");
    setStreet(user.address?.street || "");
    setCity(user.address?.city || "");
    setState(user.address?.state || "");
    setPostalCode(user.address?.postalCode || "");
    setCountry(user.address?.country || "");
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Vehicle (editable fields only) ───────────────────
  // These two the user can change:
  const [registrationNumber, setRegistrationNumber] = useState(
    selectedVehicle?.registration || "",
  );
  const [modelYear, setModelYear] = useState(
    selectedVehicle?.modelYear?.year?.toString() || "",
  );

  // ── Sync vehicle fields when switching between vehicles ──
  // Brand / Model / VehicleType come straight from the DB
  // (selected during the Brand → Model → Specs flow).
  // They are READ-ONLY here — we just display them.
  //
  // ✅ FIX: Prisma returns vehicle.brand.name  (direct relation)
  //         NOT  vehicle.model.brand.name  (that was the bug)
  useEffect(() => {
    if (!selectedVehicle) return;
    setRegistrationNumber(selectedVehicle.registration || "");
    setModelYear(selectedVehicle.modelYear?.year?.toString() || "");
  }, [selectedVehicleIndex, selectedVehicle]);

  // ── Derived display values (read-only, from DB) ──────
  const displayVehicleType = selectedVehicle?.vehicleType?.name || "—";
  const displayBrand = selectedVehicle?.brand?.name || "—"; // ✅ correct path
  const displayModel = selectedVehicle?.model?.name || "—";

  // ── Image picker ─────────────────────────────────────
  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && perm.accessPrivileges !== "limited") {
      Alert.alert(
        "Allow photo access",
        "Please allow access to your photos in Settings to choose a profile picture.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true, // square crop → small file
      aspect: [1, 1],
      quality: 0.5,
    });
    if (!result.canceled && result.assets?.[0]) {
      setPickedImage(result.assets[0]);
    }
  };

  // Returns true if the photo was saved (or nothing to upload)
  const uploadImage = async () => {
    if (!pickedImage) return true;
    try {
      const dataUrl = await uploadProfileImage(pickedImage);
      setAvatarUrl(dataUrl);
      setPickedImage(null);
      return true;
    } catch (err) {
      console.log("Upload error ❌", err?.message);
      Alert.alert(
        "Photo not saved",
        err?.message ||
          "Your details were saved, but the photo couldn't be uploaded.",
      );
      return false;
    }
  };

  // ── Save ─────────────────────────────────────────────
  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Name required", "Please enter your name.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Check email", "Please enter a valid email address.");
      return;
    }
    if (phoneChanged) {
      Alert.alert(
        "Verify your number",
        savedPhone
          ? "Verify the new mobile number with OTP first, or change it back."
          : "Verify your mobile number with OTP first, or leave it empty.",
      );
      return;
    }
    setSaving(true);
    try {
      // 1. Update personal info + address
      await updateProfile({
        name: name.trim(),
        email: email.trim(),
        dob: dob.trim(),
        address: { street, city, state, postalCode, country },
      });

      // 2. Update vehicle — only registration + modelYear are editable.
      //    Brand / model / vehicleType are already stored; we pass them
      //    so the backend can resolve relations, but they won't change.
      const vehicleChanged =
        selectedVehicle?.id &&
        ((registrationNumber || "") !== (selectedVehicle.registration || "") ||
          (modelYear || "") !==
            (selectedVehicle.modelYear?.year?.toString() || ""));
      if (vehicleChanged) {
        await updateVehicle(selectedVehicle.id, {
          registration: registrationNumber,
          vehicleType: selectedVehicle?.vehicleType?.name,
          brandName: selectedVehicle?.brand?.name, // ✅ correct path
          modelName: selectedVehicle?.model?.name,
          modelYear: modelYear,
        });
      }

      // 3. Upload profile image if changed
      const photoOk = await uploadImage();

      // 4. Refresh and go back (stay here if the photo failed, to retry)
      fetchProfile();
      if (photoOk) safeBack(router);
    } catch (err) {
      console.log("Save profile error:", err?.response?.data || err?.message);
      Alert.alert(
        "Save Failed",
        apiErrorMessage(err, "Couldn't save your profile. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
      edges={["left", "right"]}
    >
      <ScreenHeader
        title="Edit Profile"
        onBack={() => safeBack(router)}
        right={
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {saving ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <Text style={[styles.saveLabel, { color: theme.colors.primary }]}>
                Save
              </Text>
            )}
          </TouchableOpacity>
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Profile Image */}
          <TouchableOpacity onPress={pickImage} style={styles.avatarWrap}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatar} />
            ) : (
              <View
                style={[
                  styles.avatarPlaceholder,
                  { backgroundColor: theme.colors.primary + "20" },
                ]}
              >
                <Text
                  style={[
                    styles.avatarInitials,
                    { color: theme.colors.primary },
                  ]}
                >
                  {user?.name
                    ? user.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                    : "??"}
                </Text>
              </View>
            )}
            <View
              style={[
                styles.camerabadge,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              <Ionicons name="camera" size={12} color="#fff" />
            </View>
          </TouchableOpacity>

          {/* Personal Info */}
          <SectionCard
            title="Personal Info"
            icon="person-outline"
            theme={theme}
          >
            <Field
              label="Full Name"
              value={name}
              onChangeText={setName}
              icon="person-outline"
              theme={theme}
            />
            <Field
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              icon="mail-outline"
              theme={theme}
            />
            <Field
              label="Mobile Number (+91)"
              value={phone}
              onChangeText={(v) => {
                setPhone(v.replace(/\D/g, "").slice(-10));
                setOtp("");
              }}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="10-digit mobile number"
              icon="call-outline"
              theme={theme}
            />
            {phoneChanged && (
              <View
                style={[styles.otpWrap, { borderBottomColor: theme.colors.border }]}
              >
                <Text style={[styles.otpHint, { color: theme.colors.textSecondary }]}>
                  {!phone
                    ? "Your mobile number can't be removed. Enter a number or keep the old one."
                    : "We'll send an OTP to this number. It is saved only after you verify it."}
                </Text>
                {!!phone && (
                  <TouchableOpacity
                    style={[
                      styles.otpBtn,
                      { borderColor: theme.colors.primary },
                      (!isMobile(phone) || wait > 0 || sendingOtp) && {
                        opacity: 0.5,
                      },
                    ]}
                    onPress={sendPhoneOtp}
                    disabled={!isMobile(phone) || wait > 0 || sendingOtp}
                  >
                    {sendingOtp ? (
                      <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : (
                      <Text style={[styles.otpBtnText, { color: theme.colors.primary }]}>
                        {wait
                          ? `Send again in ${wait}s`
                          : sentTo === phone
                            ? "Send OTP again"
                            : "Send OTP"}
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
                {!!phone && sentTo === phone && (
                  <>
                    <Field
                      label={`OTP sent to ${phone}`}
                      value={otp}
                      onChangeText={(v) => setOtp(v.replace(/\D/g, "").slice(0, 6))}
                      keyboardType="number-pad"
                      maxLength={6}
                      textContentType="oneTimeCode"
                      autoComplete="sms-otp"
                      placeholder="6-digit OTP"
                      icon="key-outline"
                      theme={theme}
                    />
                    <TouchableOpacity
                      style={[
                        styles.otpBtn,
                        {
                          backgroundColor: theme.colors.primary,
                          borderColor: theme.colors.primary,
                        },
                        (otp.length !== 6 || verifying) && { opacity: 0.6 },
                      ]}
                      onPress={verifyPhone}
                      disabled={otp.length !== 6 || verifying}
                    >
                      {verifying ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={[styles.otpBtnText, { color: "#fff" }]}>
                          Verify & save number
                        </Text>
                      )}
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}
            <Field
              label="Date of Birth"
              value={dob}
              onChangeText={setDob}
              placeholder="DD/MM/YYYY"
              icon="calendar-outline"
              theme={theme}
            />
          </SectionCard>

          {/* Address */}
          <SectionCard title="Address" icon="location-outline" theme={theme}>
            <Field
              label="Street Address"
              value={street}
              onChangeText={setStreet}
              multiline
              icon="home-outline"
              theme={theme}
            />
            <Field
              label="City"
              value={city}
              onChangeText={setCity}
              icon="business-outline"
              theme={theme}
            />
            <Field
              label="State / Province"
              value={state}
              onChangeText={setState}
              icon="map-outline"
              theme={theme}
            />
            <Field
              label="Postal Code"
              value={postalCode}
              onChangeText={setPostalCode}
              keyboardType="numeric"
              icon="mail-outline"
              theme={theme}
            />
            <Field
              label="Country"
              value={country}
              onChangeText={setCountry}
              icon="flag-outline"
              theme={theme}
            />
          </SectionCard>

          {/* Vehicle tab switcher — only shown if user has multiple vehicles */}
          {vehicles.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 12 }}
              contentContainerStyle={{ gap: 8, paddingHorizontal: 4 }}
            >
              {vehicles.map((v, index) => (
                <TouchableOpacity
                  key={v.id}
                  onPress={() => setSelectedVehicleIndex(index)}
                  style={[
                    styles.vehicleTab,
                    {
                      borderColor:
                        selectedVehicleIndex === index
                          ? theme.colors.primary
                          : theme.colors.border,
                      backgroundColor:
                        selectedVehicleIndex === index
                          ? theme.colors.primary + "12"
                          : "transparent",
                    },
                  ]}
                >
                  <Ionicons
                    name="car-sport-outline"
                    size={14}
                    color={
                      selectedVehicleIndex === index
                        ? theme.colors.primary
                        : theme.colors.textSecondary
                    }
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "600",
                      color:
                        selectedVehicleIndex === index
                          ? theme.colors.primary
                          : theme.colors.text,
                    }}
                  >
                    {/* ✅ correct path: v.brand.name, not v.model.brand.name */}
                    {v.brand?.name || ""} {v.model?.name || ""}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* Registration / Vehicle Info */}
          <SectionCard
            title="Registration"
            icon="document-text-outline"
            theme={theme}
          >
            {/* READ-ONLY: pre-filled from DB selection, user cannot change these here */}
            <Field
              label="Vehicle Type"
              value={displayVehicleType}
              onChangeText={() => {}}
              icon="car-outline"
              editable={false}
              theme={theme}
            />
            <Field
              label="Brand"
              value={displayBrand}
              onChangeText={() => {}}
              icon="car-sport-outline"
              editable={false}
              theme={theme}
            />
            <Field
              label="Model"
              value={displayModel}
              onChangeText={() => {}}
              icon="construct-outline"
              editable={false}
              theme={theme}
            />

            {/* EDITABLE: user can update these */}
            <Field
              label="Model Year"
              value={modelYear}
              onChangeText={(v) =>
                setModelYear(v.replace(/[^0-9]/g, "").slice(0, 4))
              }
              keyboardType="numeric"
              placeholder="e.g. 2023"
              icon="calendar-outline"
              theme={theme}
            />
            <Field
              label="Registration Number"
              value={registrationNumber}
              onChangeText={setRegistrationNumber}
              icon="card-outline"
              theme={theme}
            />
          </SectionCard>

          {/* Save button at bottom */}
          <TouchableOpacity
            style={[
              styles.saveBtn,
              { backgroundColor: theme.colors.primary },
              saving && { opacity: 0.7 },
            ]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  backBtn: { flexDirection: "row", alignItems: "center", minWidth: 60 },
  backLabel: { fontSize: 16, marginLeft: 2 },
  headerTitle: { fontSize: 17, fontWeight: "700" },
  saveLabel: {
    fontSize: 15,
    fontWeight: "600",
    minWidth: 60,
    textAlign: "right",
  },

  scroll: { paddingHorizontal: 16, paddingBottom: 48, paddingTop: 8 },

  // Avatar
  avatarWrap: { alignItems: "center", marginBottom: 24, marginTop: 8 },
  avatar: { width: 90, height: 90, borderRadius: 45 },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { fontSize: 28, fontWeight: "800" },
  camerabage: {
    position: "absolute",
    bottom: 2,
    right: "30%",
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  // Sections
  sectionWrap: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
  card: {
    borderRadius: 14,
    borderWidth: 0.5,
    overflow: "hidden",
    paddingHorizontal: 14,
  },

  // Fields
  fieldWrap: { paddingVertical: 12, borderBottomWidth: 0.5 },
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  fieldLabel: { fontSize: 11, fontWeight: "600", letterSpacing: 0.3 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 10 : 8,
    fontSize: 15,
  },

  // Phone OTP
  otpWrap: { paddingVertical: 10, borderBottomWidth: 0.5, gap: 8 },
  otpHint: { fontSize: 12, lineHeight: 17 },
  otpBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  otpBtnText: { fontSize: 14, fontWeight: "700" },

  // Vehicle tabs
  vehicleTab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },

  // Save
  saveBtn: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 8,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
