// src/services/usedVehicles.service.js
//
// Second-hand vehicles (VehicleHub) for the "Buy Used Vehicles" screens.
// The app only talks to OUR server (/api/used-vehicles); it never sees the VehicleHub key.
import api, { API_URL } from "./apiClient";
import { getToken } from "./storage.service";

const BASE = "/used-vehicles";
// Both servers can be asleep (Render free plan), so allow time to wake up
const SLOW = { timeout: 60000 };
const data = (promise) => promise.then((r) => r.data?.data);

/**
 * Send photos + fields. Uses fetch so iOS adds the multipart boundary itself (see profileImage.service).
 * files: [[fieldName, pickedPhoto], ...]   Errors look like axios errors, so apiErrorMessage() works.
 */
const sendForm = async (method, path, fields, files) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) =>
    form.append(key, String(value ?? "")),
  );
  files.forEach(([name, photo], i) => {
    const type = photo.mimeType?.startsWith("image/")
      ? photo.mimeType
      : "image/jpeg";
    form.append(name, {
      uri: photo.uri,
      type,
      name: `${name}-${i}.${type === "image/png" ? "png" : "jpg"}`,
    });
  });

  const token = await getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const res = await fetch(`${API_URL}${BASE}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: form,
      signal: controller.signal,
    });
    const body = await res.json().catch(() => null);
    if (!res.ok)
      throw Object.assign(new Error("Upload failed"), {
        response: { status: res.status, data: body },
      });
    return body?.data;
  } catch (err) {
    if (err?.name === "AbortError") err.code = "ECONNABORTED";
    throw err;
  } finally {
    clearTimeout(timer);
  }
};

export const usedVehiclesApi = {
  list: (params) => data(api.get(BASE, { params, ...SLOW })),
  filters: () => data(api.get(`${BASE}/filters`, SLOW)),
  detail: (id) => data(api.get(`${BASE}/${id}`, SLOW)),
  reportVehicle: (id, body) => data(api.post(`${BASE}/${id}/report`, body)),

  cart: () => data(api.get(`${BASE}/cart`, SLOW)),
  addToCart: (vehicleId) => data(api.post(`${BASE}/cart`, { vehicleId })),
  removeFromCart: (vehicleId) =>
    data(api.delete(`${BASE}/cart/${vehicleId}`)),

  requests: () => data(api.get(`${BASE}/requests`, SLOW)),
  sendRequest: (body) => data(api.post(`${BASE}/requests`, body, SLOW)),
  cancelRequest: (id) => data(api.patch(`${BASE}/requests/${id}/cancel`)),

  chats: () => data(api.get(`${BASE}/chats`, SLOW)),
  startChat: (vehicleId) => data(api.post(`${BASE}/chats`, { vehicleId })),
  messages: (id) => data(api.get(`${BASE}/chats/${id}/messages`)),
  sendMessage: (id, body) =>
    data(api.post(`${BASE}/chats/${id}/messages`, body)),
  markRead: (id) => data(api.patch(`${BASE}/chats/${id}/read`)),
  setBlocked: (id, blocked) =>
    data(api[blocked ? "post" : "delete"](`${BASE}/chats/${id}/block`)),
  reportUser: (id, body) => data(api.post(`${BASE}/chats/${id}/report`, body)),

  // Selling
  seller: () => data(api.get(`${BASE}/sell`, SLOW)),
  sendSellerOtp: (phone) =>
    data(api.post(`${BASE}/sell/otp`, { phone }, SLOW)),
  saveSeller: (body) => data(api.put(`${BASE}/sell`, body, SLOW)),
  sendSellerId: ({ pan, aadhaar }) =>
    sendForm(
      "POST",
      "/sell/id",
      { consent: true, ...(aadhaar && { aadhaarMasked: true }) },
      [["pan", pan], ...(aadhaar ? [["aadhaar", aadhaar]] : [])],
    ),
  /** One-time link that signs this seller in on the VehicleHub website (same account) */
  webLoginLink: () => data(api.post(`${BASE}/sell/web-login`, null, SLOW)),
  myVehicles: () => data(api.get(`${BASE}/sell/vehicles`, SLOW)),
  myVehicle: (id) => data(api.get(`${BASE}/sell/vehicles/${id}`, SLOW)),
  /** photos: saved ones are links, new ones are picked photos */
  saveVehicle: ({ id, fields, photos, rc }) =>
    sendForm(
      id ? "PUT" : "POST",
      `/sell/vehicles${id ? `/${id}` : ""}`,
      {
        ...fields,
        ...(id && {
          existingImages: JSON.stringify(
            photos.filter((p) => typeof p === "string"),
          ),
        }),
      },
      [
        ...photos
          .filter((p) => typeof p !== "string")
          .map((p) => ["images", p]),
        ...(rc ? [["rcFront", rc]] : []),
      ],
    ),
  markSold: (id) =>
    data(api.patch(`${BASE}/sell/vehicles/${id}/sold`, {}, SLOW)),
  deleteVehicle: (id) =>
    data(api.delete(`${BASE}/sell/vehicles/${id}`, SLOW)),
  buyerRequests: () => data(api.get(`${BASE}/sell/requests`, SLOW)),
  answerRequest: ({ id, accept, reason }) =>
    data(
      api.patch(
        `${BASE}/sell/requests/${id}/${accept ? "accept" : "reject"}`,
        { reason },
        SLOW,
      ),
    ),

  saveDevice: (token) => data(api.post(`${BASE}/devices`, { token })),
};
