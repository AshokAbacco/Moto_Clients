import express from "express";
import authRoutes from "./auth.routes.js";
import userRoutes from "./user.routes.js";
import serviceRoutes from "./service.routes.js";
import vehicleRoutes from "./vehicle.routes.js";
import marketplaceRoutes from "./marketplace.routes.js";
import externalProxyRoutes from "./externalProxyRoutes.js";
import packageRoutes from "./package.routes.js";
import notificationRoutes from "./notification.routes.js"; // ← NEW
import sparePartsRoutes from "./sparePartsRoutes.js";
import chatRoutes from "./chat.routes.js";
import usedVehiclesRoutes from "./usedVehiclesRoutes.js";
import { notify } from "../controllers/notify.controller.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/services", serviceRoutes);
router.use("/vehicles", vehicleRoutes);
router.use("/marketplace", marketplaceRoutes);
router.use("/v1", externalProxyRoutes);
router.use("/packages", packageRoutes);
router.use("/notifications", notificationRoutes);
router.use("/spare-parts", sparePartsRoutes);
router.use("/chat", chatRoutes);
router.use("/used-vehicles", usedVehiclesRoutes);
router.post("/notify", notify); // garage CRM + parts store -> phone notification (X-Notify-Key)
export default router;
