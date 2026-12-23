// server/src/routes/usedVehiclesRoutes.js
//
// Second-hand vehicles (VehicleHub) for the Motor Konnect app. Mounted at /api/used-vehicles.
// Browsing is public; cart, buy requests and chat need login.
import express from "express";
import { authenticate, authenticateUser } from "../middleware/auth.middleware.js";
import * as used from "../controllers/usedVehicles.controller.js";
import * as sell from "../controllers/sellUsedVehicles.controller.js";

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

// Sell from the app
router.get("/sell", authenticate, sell.getSeller);
router.post("/sell/otp", authenticate, sell.limitOtp, sell.sendPhoneOtp);
router.put("/sell", authenticate, sell.saveSeller);
router.post("/sell/id", authenticate, sell.sendId);
router.post("/sell/web-login", authenticate, sell.webLogin); // "Open VehicleHub": one-time sign-in link
router.get("/sell/vehicles", authenticate, sell.myVehicles);
router.post("/sell/vehicles", authenticate, sell.addVehicle);
router.get("/sell/vehicles/:id", authenticate, sell.myVehicle);
router.put("/sell/vehicles/:id", authenticate, sell.editVehicle);
router.patch("/sell/vehicles/:id/sold", authenticate, sell.markSold);
router.delete("/sell/vehicles/:id", authenticate, sell.deleteVehicle);
router.get("/sell/requests", authenticate, sell.buyerRequests);
router.patch("/sell/requests/:id/accept", authenticate, sell.acceptRequest);
router.patch("/sell/requests/:id/reject", authenticate, sell.rejectRequest);

router.get("/", used.listVehicles);
router.get("/filters", used.vehicleFilters);
router.get("/:id", authenticateUser, used.vehicleDetail); // signed in: also phone, cart and request state
router.post("/:id/report", authenticate, used.reportVehicle);

export default router;
