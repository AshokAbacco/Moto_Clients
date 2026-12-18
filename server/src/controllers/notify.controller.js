// server/src/controllers/notify.controller.js
//
// POST /api/notify — phone notifications for app users, from our other servers:
//   - garage CRM (auto-garage-crm): service booking accepted / rejected
//   - MotorDesk spare-parts store: order accepted, packed, shipped, delivered, cancelled
//
// They know the customer by phone number. We find the app user and ask VehicleHub (which keeps the
// phones that are logged in, see usedVehicles.controller.js) to send it with the Motor Konnect tune.
//
// .env:
//   NOTIFY_API_KEY=<32+ random characters>  the same value as MOTOR_KONNECT_NOTIFY_KEY on the
//                                           CRM and the store. Without it this endpoint is off.
// Headers: X-Notify-Key: <NOTIFY_API_KEY>
// Body:    { phone, title, body, screen?: "bookings" | "parts-order", orderId?, bookingId? }
import crypto from "crypto";
import axios from "axios";
import prisma from "../config/db.js";

const sha = (v) => crypto.createHash("sha256").update(String(v)).digest();
const fail = (res, status, message) => res.status(status).json({ success: false, message });
const SCREENS = ["bookings", "parts-order"];

const vehicleHubUrl = () =>
  (process.env.VEHICLEHUB_API_URL || "https://vehiclehub-backend-6z6k.onrender.com").replace(/\/+$/, "");

export const notify = async (req, res) => {
  const expected = String(process.env.NOTIFY_API_KEY || "").trim();
  if (expected.length < 32) {
    console.error("NOTIFY_API_KEY is missing or shorter than 32 characters: /api/notify is off.");
    return fail(res, 503, "Notifications are not set up.");
  }
  if (!crypto.timingSafeEqual(sha(req.get("x-notify-key") || ""), sha(expected))) return fail(res, 401, "Invalid key");

  const b = req.body || {};
  const ten = String(b.phone || "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(ten)) return fail(res, 400, "Invalid phone");
  const title = String(b.title || "").trim().slice(0, 80);
  const body = String(b.body || "").trim().slice(0, 240);
  if (!title || !body) return fail(res, 400, "Title and message are required");

  try {
    // Phones are saved as 91XXXXXXXXXX (older accounts: 10 digits or +91...)
    const users = await prisma.user.findMany({
      where: { phone: { in: [`91${ten}`, ten, `+91${ten}`] }, isActive: true },
      select: { id: true },
      take: 3,
    });
    // Answer now: the CRM and the store never wait for, or fail because of, a notification
    res.status(202).json({ success: true, message: users.length ? "Sending" : "No app user with this phone" });

    const key = process.env.VEHICLEHUB_PARTNER_KEY || "";
    if (!users.length || !key) {
      if (!key) console.error("notify: VEHICLEHUB_PARTNER_KEY is missing");
      return;
    }
    const data = {
      ...(SCREENS.includes(b.screen) && { screen: b.screen }),
      ...(b.orderId !== undefined && { orderId: String(b.orderId) }),
      ...(b.bookingId !== undefined && { bookingId: String(b.bookingId) }),
    };
    await Promise.all(
      users.map((u) =>
        axios
          .post(
            `${vehicleHubUrl()}/api/partner/notify`,
            { customerId: u.id, title, body, data },
            { headers: { "X-Partner-Key": key }, timeout: 60000 }, // VehicleHub may be waking up
          )
          .catch((err) => console.error("notify failed:", err.response?.status || err.code || err.message)),
      ),
    );
  } catch (err) {
    console.error("notify error:", err.message);
    if (!res.headersSent) fail(res, 500, "Could not send the notification");
  }
};
