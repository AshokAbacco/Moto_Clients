// server/src/routes/usedVehiclesRoutes.js
//
// Second-hand vehicles (VehicleHub) for the Motor Konnect app. Mounted at /api/used-vehicles.
// Browsing is public; cart, buy requests and chat need login.
import express from "express";
import { authenticate, authenticateUser } from "../middleware/auth.middleware.js";
import * as used from "../controllers/usedVehicles.controller.js";

const router = express.Router();

router.get("/cart", authenticate, used.getCart);
router.post("/cart", authenticate, used.addToCart);
router.delete("/cart/:vehicleId", authenticate, used.removeFromCart);

router.get("/requests", authenticate, used.myRequests);
router.post("/requests", authenticate, used.sendRequest);
router.patch("/requests/:id/cancel", authenticate, used.cancelRequest);

router.get("/chats", authenticate, used.myChats);
router.post("/chats", authenticate, used.startChat);
router.get("/chats/:id/messages", authenticate, used.chatMessages);
router.post("/chats/:id/messages", authenticate, used.sendMessage);
router.patch("/chats/:id/read", authenticate, used.markChatRead);
router.post("/chats/:id/block", authenticate, used.blockUser);
router.delete("/chats/:id/block", authenticate, used.unblockUser);
router.post("/chats/:id/report", authenticate, used.reportUser);

router.post("/devices", authenticate, used.saveDevice);
router.delete("/devices", authenticate, used.removeDevice);

router.get("/", used.listVehicles);
router.get("/filters", used.vehicleFilters);
router.get("/:id", authenticateUser, used.vehicleDetail); // signed in: also phone, cart and request state
router.post("/:id/report", authenticate, used.reportVehicle);

export default router;
