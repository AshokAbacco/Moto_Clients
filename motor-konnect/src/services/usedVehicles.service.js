// src/services/usedVehicles.service.js
//
// Second-hand vehicles (VehicleHub) for the "Buy Used Vehicles" screens.
// The app only talks to OUR server (/api/used-vehicles); it never sees the VehicleHub key.
import api from "./apiClient";

const BASE = "/used-vehicles";
// Both servers can be asleep (Render free plan), so allow time to wake up
const SLOW = { timeout: 60000 };
const data = (promise) => promise.then((r) => r.data?.data);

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

  saveDevice: (token) => data(api.post(`${BASE}/devices`, { token })),
};
