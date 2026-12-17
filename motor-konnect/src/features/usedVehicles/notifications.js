// Phone notifications for seller replies and answered buy requests.
//
// Optional on purpose: needs the expo-notifications native module (a new app
// build) and Firebase / Apple push set up in EAS. Without them everything here
// does nothing and the rest of the app works as before.
import { useEffect } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo";
import { useRouter } from "expo-router";
import { useAuth } from "../../providers/AuthProvider";
import { savePushToken } from "../../services/pushToken.service";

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

async function register(ask) {
  const N = notifications();
  if (!N) return;
  try {
    if (Platform.OS === "android")
      await N.setNotificationChannelAsync("default", {
        name: "Messages and requests",
        importance: N.AndroidImportance.HIGH,
      });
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

/** Ask once it is useful: after the buyer starts a chat or sends a request */
export const askForNotifications = () => register(true);

/** Mounted once in app/_layout.jsx */
export function UsedVehicleNotifications() {
  const { user } = useAuth();
  const router = useRouter();
  const userId = user?.id;

  useEffect(() => {
    if (userId) register(false);
  }, [userId]);

  useEffect(() => {
    const N = notifications();
    if (!N) return;
    const openFrom = (response) => {
      const data = response?.notification?.request?.content?.data;
      if (data?.screen === "chat" && data.conversationId)
        router.push({
          pathname: "/used-vehicles/chats/[id]",
          params: { id: data.conversationId },
        });
      else if (data?.screen === "requests")
        router.push("/used-vehicles/requests");
      else if (data?.screen === "my-vehicles")
        router.push("/used-vehicles/sell");
      else if (data?.screen === "buyer-requests")
        router.push("/used-vehicles/sell/requests");
    };
    // App was closed and opened by tapping the notification
    const first = N.getLastNotificationResponse?.();
    if (first) {
      openFrom(first);
      N.clearLastNotificationResponse?.();
    }
    const sub = N.addNotificationResponseReceivedListener(openFrom);
    return () => sub.remove();
  }, [router]);

  return null;
}
