import api from "../../services/apiClient";

const updateProfile = async (payload) => {
  const { data } = await api.put("/users/me", payload);
  return data;
};

// Add / change mobile number: OTP goes to the NEW number, then it is saved
const sendPhoneOtp = async (phone) => {
  const { data } = await api.post("/auth/phone/send-otp", { phone });
  return data;
};

const changePhone = async (phone, otp) => {
  const { data } = await api.put("/auth/me/phone", { phone, otp });
  return data;
};

export default {
  updateProfile,
  sendPhoneOtp,
  changePhone,
};
