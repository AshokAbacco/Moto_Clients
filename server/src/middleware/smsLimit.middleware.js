// server/src/middleware/smsLimit.middleware.js
//
// Login OTP by SMS costs money and is public, so it is limited:
//   per phone number:   1 a minute, 5 an hour
//   per network address: 20 an hour (Render puts the caller's address last in X-Forwarded-For)
// Counted in memory: a server restart starts the counts again, which is fine for this purpose.
// A request that fails (no SMS sent) is not counted.
const HOUR = 60 * 60 * 1000;
const sent = new Map(); // "phone:<10 digits>" | "ip:<address>" -> times

const callerIp = (req) => {
  const forwarded = String(req.get("x-forwarded-for") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return forwarded.at(-1) || req.socket?.remoteAddress || "unknown";
};

export const limitLoginSms = (req, res, next) => {
  const phone = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
  if (!phone) return next(); // email OTP or a bad request: the controller answers
  const now = Date.now();
  if (sent.size > 20000) sent.clear();
  const rules = [
    { key: `phone:${phone}`, perHour: 5, gapMs: 60 * 1000 },
    { key: `ip:${callerIp(req)}`, perHour: 20, gapMs: 0 },
  ];
  const recent = rules.map((r) => (sent.get(r.key) || []).filter((t) => now - t < HOUR));
  const fail = (message) => res.status(429).json({ success: false, message });
  if (rules.some((r, i) => r.gapMs && recent[i].length && now - recent[i].at(-1) < r.gapMs))
    return fail("Please wait a minute before asking for another OTP.");
  if (rules.some((r, i) => recent[i].length >= r.perHour)) return fail("Too many OTP requests. Please try again after an hour.");

  // Counted now, so many requests at the same time can't slip through; taken back if no SMS went out
  rules.forEach((r, i) => sent.set(r.key, [...recent[i], now]));
  res.on("finish", () => {
    if (res.statusCode >= 300) rules.forEach((r) => sent.set(r.key, (sent.get(r.key) || []).filter((t) => t !== now)));
  });
  next();
};
