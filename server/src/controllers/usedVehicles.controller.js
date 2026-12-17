// server/src/controllers/usedVehicles.controller.js
//
// Second-hand vehicles from VehicleHub (pre-owned.themotordesk.com) for the Motor Konnect app.
// The app calls OUR server; we call VehicleHub's partner API with a secret key and tell it which
// customer is asking. Nothing is stored here: vehicles, carts, requests and chats stay in VehicleHub.
//
// Customers are identified by their Motor Konnect user id, never by phone: people can change the phone
// in their profile without an OTP, so a phone match could open someone else's chats and requests.
//
// .env:
//   VEHICLEHUB_API_URL=https://vehiclehub-backend-6z6k.onrender.com
//   VEHICLEHUB_PARTNER_KEY=<same value as PARTNER_API_KEY on the VehicleHub server>
import axios from "axios";
import prisma from "../config/db.js";

const apiUrl = () =>
  (process.env.VEHICLEHUB_API_URL || "https://vehiclehub-backend-6z6k.onrender.com").replace(/\/+$/, "");

const TIMEOUT = 60000; // VehicleHub may be waking up (Render free plan)

const UPLOAD_TIMEOUT = 180000;
const MAX_UPLOAD = 60 * 1024 * 1024;

const customerHeaders = async (userId) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true, lastName: true } });
  const name = [user?.fullName, user?.lastName].filter(Boolean).join(" ").trim();
  return { "X-Customer-Id": userId, ...(name && { "X-Customer-Name": encodeURIComponent(name) }) };
};

/**
 * Forward to VehicleHub and pass its answer (or its error message) straight back to the app.
 * upload: photos are passed on as they arrive, without keeping them in this server's memory.
 */
export const forward = (method, path, body, { upload = false } = {}) => async (req, res) => {
  try {
    const key = process.env.VEHICLEHUB_PARTNER_KEY || "";
    if (!key) {
      console.error("VEHICLEHUB_PARTNER_KEY is missing on the server");
      return res.status(503).json({ success: false, message: "Used vehicles are not available yet. Please try again later." });
    }
    if (upload) {
      const size = Number(req.get("content-length"));
      if (!req.is("multipart/form-data") || !size) return res.status(400).json({ success: false, message: "Could not read the photos." });
      if (size > MAX_UPLOAD) return res.status(413).json({ success: false, message: "The photos are too large. Please use fewer photos." });
    }
    const r = await axios({
      method,
      url: `${apiUrl()}/api/partner${path(req)}`,
      params: method === "get" ? req.query : undefined,
      data: upload ? req : body ? body(req) : undefined,
      timeout: upload ? UPLOAD_TIMEOUT : TIMEOUT,
      // A photo stream can't be sent twice, so redirects are off
      ...(upload && { maxBodyLength: MAX_UPLOAD, maxRedirects: 0 }),
      headers: {
        Accept: "application/json",
        "X-Partner-Key": key,
        ...(upload && { "Content-Type": req.get("content-type"), "Content-Length": req.get("content-length") }),
        ...(req.user ? await customerHeaders(req.user.id) : {}),
      },
    });
    return res.status(r.status).json(r.data);
  } catch (err) {
    const upstream = err.response?.status;
    const slow = err.code === "ECONNABORTED";
    // 401 from VehicleHub means OUR key is wrong. Never pass it on: the app would treat it as a logout.
    const status = upstream === 401 ? 502 : upstream || (slow ? 504 : 502);
    if (status >= 500) console.error("used-vehicles error:", method, upstream || err.code || err.message);
    const message =
      (status < 500 && err.response?.data?.message) ||
      (slow ? "This is taking longer than usual. Please try again." : "Used vehicles are not available right now. Please try again.");
    return res.status(status).json({ success: false, message });
  }
};

export const id = (value) => encodeURIComponent(String(value));
export const pick = (...keys) => (req) => Object.fromEntries(keys.filter((k) => req.body?.[k] !== undefined).map((k) => [k, req.body[k]]));

// Browse
export const listVehicles = forward("get", () => "/vehicles");
export const vehicleFilters = forward("get", () => "/vehicles/filters");
export const vehicleDetail = forward("get", (req) => `/vehicles/${id(req.params.id)}`);
export const reportVehicle = forward("post", (req) => `/vehicles/${id(req.params.id)}/report`, pick("reason", "details"));

// Cart
export const getCart = forward("get", () => "/cart");
export const addToCart = forward("post", () => "/cart", pick("vehicleId"));
export const removeFromCart = forward("delete", (req) => `/cart/${id(req.params.vehicleId)}`);

// Buy requests (no payment: buyer and seller settle directly)
export const myRequests = forward("get", () => "/requests");
export const sendRequest = forward("post", () => "/requests", pick("vehicleId", "offerPrice", "buyerName", "buyerPhone", "message"));
export const cancelRequest = forward("patch", (req) => `/requests/${id(req.params.id)}/cancel`);

// Chat with the seller
const chat = (suffix = "") => (req) => `/conversations/${id(req.params.id)}${suffix}`;
export const myChats = forward("get", () => "/conversations");
export const startChat = forward("post", () => "/conversations", pick("vehicleId"));
export const chatMessages = forward("get", chat("/messages"));
export const sendMessage = forward("post", chat("/messages"), pick("text", "offerPrice"));
export const markChatRead = forward("patch", chat("/read"));
export const blockUser = forward("post", chat("/block"));
export const unblockUser = forward("delete", chat("/block"));
export const reportUser = forward("post", chat("/report"), pick("reason", "details"));

// Phone notifications
export const saveDevice = forward("post", () => "/devices", pick("token"));
export const removeDevice = forward("delete", () => "/devices", pick("token"));
