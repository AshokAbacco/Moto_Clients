// Small helpers shared by the garage and service screens.

// The app's car segments → the vehicle groups garages price by in the CRM
// (SEDAN, SUV, HATCHBACK, SUV_COUPE, MPV, LUXURY).
const SEGMENT_TO_PRICE_TYPE = {
  HATCHBACK: "HATCHBACK",
  SEDAN: "SEDAN",
  SUV: "SUV",
  SUV_COUPE: "SUV_COUPE",
  MPV: "MPV",
  LUXURY: "LUXURY",
  SUPER_LUXURY: "LUXURY",
  PICKUP: "SUV",
  VAN: "MPV",
};

export function priceTypeForSegment(segment) {
  const key = String(segment || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  return SEGMENT_TO_PRICE_TYPE[key] || null;
}

const toNum = (v) => {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** The garage's position, or null if the garage hasn't set one. */
export function garagePosition(garage) {
  const lat = toNum(garage?.latitude ?? garage?.companyLatitude);
  const lng = toNum(garage?.longitude ?? garage?.companyLongitude);
  if (lat === null || lng === null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}

/** Straight-line distance in km between the user and a garage, or null if unknown. */
export function distanceKm(userLocation, garage) {
  const g = garagePosition(garage);
  if (!g || !userLocation) return null;
  const { lat, lng } = userLocation;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(g.lat - lat);
  const dLng = rad(g.lng - lng);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(g.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** "850 m" / "4.2 km" / "38 km" */
export function formatDistance(km) {
  if (km === null || km === undefined || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Nearest first; garages without a location go last, keeping their order. */
export function sortByDistance(list, userLocation, getGarage = (x) => x) {
  if (!userLocation) return list;
  return list
    .map((item, i) => ({ item, i, d: distanceKm(userLocation, getGarage(item)) }))
    .sort((a, b) => {
      if (a.d === null && b.d === null) return a.i - b.i;
      if (a.d === null) return 1;
      if (b.d === null) return -1;
      return a.d - b.d;
    })
    .map((x) => x.item);
}

export const garageName = (g) => g?.companyName || g?.name || g?.username || "Garage";
export const garageAddress = (g) => g?.companyAddress || g?.address || null;
