// Phone notifications for the whole app: service bookings, spare-part orders, used-vehicle
// chats and buy requests. They play the Motor Konnect tune (assets/sounds/alert.wav).
//
// Sent by the VehicleHub server through Expo's push service. Needs a build that has
// expo-notifications, Firebase (google-services.json) and the Apple push key on expo.dev.
// Without them everything here does nothing and the rest of the app works as before.
import { useEffect } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../providers/AuthProvider";
import { savePushToken } from "../../services/pushToken.service";

// Android plays a channel's sound, and a channel's sound can't change once it exists:
// use a new channel id if the tune ever changes.
export const ALERT_CHANNEL = "alerts";
const ALERT_SOUND = "alert.wav";

let lib;
const notifications = () => {
  if (lib !== undefined) return lib;
  lib = null;
  // Builds made before this feature don't have the module; importing it there would crash
  if (
    Platform.OS !== "web" &&
    Constants.executionEnvironment !== "storeClient" && // Expo Go
    requireOptionalNativeModule("ExpoPushTokenManager")
  ) {
    lib = require("expo-notifications");
    lib.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
  return lib;
};

async function createChannel(N) {
  if (Platform.OS !== "android") return;
  await N.setNotificationChannelAsync(ALERT_CHANNEL, {
    name: "Bookings, orders and messages",
    importance: N.AndroidImportance.HIGH,
    sound: ALERT_SOUND,
    vibrationPattern: [0, 250, 150, 250],
    enableVibrate: true,
    lockscreenVisibility: N.AndroidNotificationVisibility.PUBLIC,
  });
}

async function register(ask) {
  const N = notifications();
  if (!N) return;
  try {
    await createChannel(N); // before asking: Android 13+ shows the permission prompt only once a channel exists
    let { granted, canAskAgain } = await N.getPermissionsAsync();
    if (!granted && ask && canAskAgain)
      ({ granted } = await N.requestPermissionsAsync());
    if (!granted) return;
    const { data: token } = await N.getExpoPushTokenAsync({
      projectId: Constants.expoConfig?.extra?.eas?.projectId,
    });
    await savePushToken(token);
  } catch (err) {
    if (__DEV__) console.warn("Notifications not available:", err?.message);
  }
}

/** Ask again when it is clearly useful (after starting a chat or sending a request) */
export const askForNotifications = () => register(true);

// Where a tap on a notification opens the app
const target = (data) => {
  switch (data?.screen) {
    case "chat":
      return data.conversationId
        ? { pathname: "/used-vehicles/chats/[id]", params: { id: data.conversationId } }
        : null;
    case "requests":
      return "/used-vehicles/requests";
    case "my-vehicles":
      return "/used-vehicles/sell";
    case "buyer-requests":
      return "/used-vehicles/sell/requests";
    case "parts-order":
      return data.orderId
        ? { pathname: "/parts/orders/[id]", params: { id: data.orderId } }
        : "/parts/orders";
    case "bookings":
      return "/service-history";
    default:
      return null;
  }
};

/** Mounted once in app/_layout.jsx */
export function UsedVehicleNotifications() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = user?.id;

  // Logged in: ask once (the phone won't ask again after "Don't allow") and save this phone
  useEffect(() => {
    if (userId) register(true);
  }, [userId]);

  useEffect(() => {
    const N = notifications();
    if (!N) return;
    const openFrom = (response) => {
      const to = target(response?.notification?.request?.content?.data);
      if (to) router.push(to);
    };
    // App was closed and opened by tapping the notification
    const first = N.getLastNotificationResponse?.();
    if (first) {
      openFrom(first);
      N.clearLastNotificationResponse?.();
    }
    const tapped = N.addNotificationResponseReceivedListener(openFrom);
    // Arrived while the app is open: refresh what it shows
    const received = N.addNotificationReceivedListener(() =>
      queryClient.invalidateQueries(),
    );
    return () => {
      tapped.remove();
      received.remove();
    };
  }, [router, queryClient]);

  return null;
}
