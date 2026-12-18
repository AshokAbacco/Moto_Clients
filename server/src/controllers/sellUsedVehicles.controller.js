// server/src/controllers/sellUsedVehicles.controller.js
//
// Selling a second-hand vehicle from the app. Everything is stored in VehicleHub; this server only
// checks the seller's phone by OTP, because it is the one that can send SMS.
// VehicleHub accepts a phone number from us only after that check.
import bcrypt from "bcrypt";
import prisma from "../config/db.js";
import { sendOtp } from "./otp.controller.js";
import { forward, id, pick } from "./usedVehicles.controller.js";

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const tenDigits = (phone) => String(phone || "").replace(/\D/g, "").slice(-10);

// ---------------- Phone OTP ----------------
// SMS costs money: at most 1 a minute and 5 an hour for each user and for each number
const sent = new Map(); // "user:<id>" | "phone:<number>" -> times
const HOUR = 60 * 60 * 1000;

export const limitOtp = (req, res, next) => {
  const now = Date.now();
  const keys = [`user:${req.user.id}`, `phone:${tenDigits(req.body?.phone)}`];
  if (sent.size > 5000) sent.clear();
  const recent = keys.map((k) => (sent.get(k) || []).filter((t) => now - t < HOUR));
  if (recent.some((times) => times.length && now - times.at(-1) < 60 * 1000)) return fail(res, 429, "Please wait a minute before asking for another OTP.");
  if (recent.some((times) => times.length >= 5)) return fail(res, 429, "Too many OTPs. Please try again after an hour.");
  // Counted now, so many requests at the same time can't slip through; taken back if no SMS went out
  keys.forEach((k, i) => sent.set(k, [...recent[i], now]));
  res.on("finish", () => {
    if (res.statusCode >= 300) keys.forEach((k) => sent.set(k, (sent.get(k) || []).filter((t) => t !== now)));
  });
  next();
};

export const sendPhoneOtp = sendOtp;

const MAX_WRONG = 5;
const wrong = new Map(); // OTP record id -> wrong tries

/** -> { record } when the code is right, else { error } */
const checkOtp = async (ten, otp) => {
  const record = await prisma.oTP.findFirst({ where: { mobile: `91${ten}` }, orderBy: { createdAt: "desc" } });
  if (!record) return { error: "No OTP was sent to this number. Tap Send OTP." };
  if (record.expiresAt < new Date()) return { error: "This OTP has expired. Please ask for a new one." };
  if ((wrong.get(record.id) || 0) >= MAX_WRONG) return { error: "Too many wrong attempts. Please ask for a new OTP." };
  // Counted before the check, so many guesses at the same time are limited too
  if (wrong.size > 5000) wrong.clear();
  wrong.set(record.id, (wrong.get(record.id) || 0) + 1);
  if (!(await bcrypt.compare(otp, record.otp))) return { error: "Incorrect OTP. Please check the code and try again." };
  return { record };
};

const details = ["fullName", "city", "state", "whatsapp"];
const saveDetails = forward("put", () => "/seller", pick(...details));
const saveDetailsAndPhone = forward("put", () => "/seller", (req) => ({ ...pick(...details)(req), phone: req.verifiedPhone }));

// PUT /sell  { fullName, city, state, whatsapp?, phone?, otp? }  — phone needs its OTP
export const saveSeller = async (req, res, next) => {
  try {
    if (!req.body?.phone) return saveDetails(req, res);
    const ten = tenDigits(req.body.phone);
    const { record, error } = await checkOtp(ten, String(req.body.otp || "").trim());
    if (error) return fail(res, 400, error);
    req.verifiedPhone = `91${ten}`;
    await saveDetailsAndPhone(req, res);
    // Used once. If saving failed the same code still works, so the seller doesn't need another SMS.
    if (res.statusCode < 300) await prisma.oTP.deleteMany({ where: { id: record.id } });
    else wrong.delete(record.id);
  } catch (err) {
    if (res.headersSent) console.error("sell phone OTP:", err.message);
    else next(err);
  }
};

// ---------------- Everything else goes straight to VehicleHub ----------------
const vehicle = (suffix = "") => (req) => `/seller/vehicles/${id(req.params.id)}${suffix}`;
const request = (suffix) => (req) => `/seller/requests/${id(req.params.id)}${suffix}`;
const upload = { upload: true };

export const getSeller = forward("get", () => "/seller");
export const sendId = forward("post", () => "/seller/id", null, upload);
export const webLogin = forward("post", () => "/seller/web-login");
export const myVehicles = forward("get", () => "/seller/vehicles");
export const myVehicle = forward("get", vehicle());
export const addVehicle = forward("post", () => "/seller/vehicles", null, upload);
export const editVehicle = forward("put", vehicle(), null, upload);
export const markSold = forward("patch", vehicle("/sold"));
export const deleteVehicle = forward("delete", vehicle());
export const buyerRequests = forward("get", () => "/seller/requests");
export const acceptRequest = forward("patch", request("/accept"));
export const rejectRequest = forward("patch", request("/reject"), pick("reason"));
