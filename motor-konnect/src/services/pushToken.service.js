// src/services/pushToken.service.js
// Which phone gets the logged-in user's notifications (see features/usedVehicles/notifications.js).
import api from "./apiClient";
import { getToken } from "./storage.service";
import { usedVehiclesApi } from "./usedVehicles.service";

let current = null;

export async function savePushToken(token) {
  await usedVehiclesApi.saveDevice(token);
  current = token;
}

/** On logout: stop this person's notifications on this phone. Never delays or blocks the logout. */
export async function forgetPushToken() {
  if (!current) return;
  const token = current;
  current = null;
  const login = await getToken(); // read before logout removes it
  api
    .delete("/used-vehicles/devices", {
      data: { token },
      headers: { Authorization: `Bearer ${login}` },
    })
    .catch(() => {}); // the next person who logs in on this phone takes the token over
}
