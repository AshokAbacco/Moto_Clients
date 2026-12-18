// auth.routes.js
import express from "express";
import {
  getProfile,
  updateProfile,
  addVehicle,
  getVehicles,
  updateVehicle,
  getVehicleById,
  deleteVehicle,
  addGuestVehicle,
  uploadProfileImage,
  getProfileImage,
  setPrimaryVehicle,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/upload.middleware.js";
import { limitLoginSms } from "../middleware/smsLimit.middleware.js";
import {
  sendOtp,
  verifyOtp,
  sendEmailOTP,
  verifyEmailOTP,
  completeProfile,
  sendLoginOtp,
  verifyLoginOtp,
  sendPhoneChangeOtp,
  changePhone,
} from "../controllers/otp.controller.js";
import { limitOtp } from "../controllers/sellUsedVehicles.controller.js";

const router = express.Router();

// Public - login OTP. Phone (SMS) when a phone is sent — this is what the
// Motor Konnect app uses, email optional. Email-only requests get email OTP.
router.post("/send-otp", limitLoginSms, sendLoginOtp);
router.post("/verify-otp", verifyLoginOtp);

// Public - explicit variants
router.post("/send-sms-otp", limitLoginSms, sendOtp);
router.post("/verify-sms-otp", verifyOtp);
router.post("/send-email-otp", sendEmailOTP);
router.post("/verify-email-otp", verifyEmailOTP);

// Protected — profile
router.get("/me", authenticate, getProfile);
router.get("/profile-image", authenticate, getProfileImage);
router.put("/me", authenticate, updateProfile);

// Protected — add / change mobile number (saved only after its OTP)
router.post("/phone/send-otp", authenticate, limitOtp, sendPhoneChangeOtp);
router.put("/me/phone", authenticate, changePhone);
router.post("/guest/vehicles", addGuestVehicle);

// Full Name, after verify OTP
router.post("/complete-profile", authenticate, completeProfile);

// Protected — vehicles
router.post("/vehicles", authenticate, addVehicle);
router.get("/vehicles", authenticate, getVehicles);
router.get("/vehicles/:id", authenticate, getVehicleById);
router.put("/vehicles/:id", authenticate, updateVehicle);
router.delete("/vehicles/:id", authenticate, deleteVehicle);
router.put(
  "/profile-image",
  authenticate,
  upload.single("image"),
  uploadProfileImage,
);
router.patch("/vehicles/:id/primary", authenticate, setPrimaryVehicle);

export default router;
