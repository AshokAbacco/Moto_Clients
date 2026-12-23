// Package service names, without repeats
export function uniqueServiceNames(services) {
  const seen = new Set();
  const out = [];
  (services || []).forEach((s) => {
    const name = String(s?.serviceName || s?.name || "").trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  });
  return out;
}
