// src/store/useAppStore.js
//
// Global memory cloud for Moto.
//
// UPDATE: garages now live here too. Your backend has no `GET
// /garages/:id` — garages only come from one bulk CRM call
// (`/external/users`). So "ID-driven navigation with lazy per-screen
// fetch" for garage detail screens isn't literally possible yet; the
// honest version of it is: fetch garages ONCE (here), cache them, and
// let any screen resolve a garageId against this cache instead of
// receiving the full object via route params.
//
// TODO once vehicle.service.js is confirmed: wire hydrateVehicleType()
// to real persistence (marked below).

import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getSelectedVehicle } from "../features/vehicle/vehicle.service";
import { priceTypeForSegment } from "../utils/garageInfo";
// TODO: uncomment once vehicle.service.js is confirmed
// import { getSelectedVehicle, setSelectedVehicle } from "../features/vehicle/vehicle.service";

import { API_BASE_URL as BASE_URL } from "../constants/config";
// No API key in the app: our server adds the CRM key itself (CRM_API_KEY on
// the server). Keys inside an app can always be extracted.

const HOME_PRIORITY_KEY = "mk_home_priority";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// GET with a timeout (Render free servers can take ~50s to wake up)
async function getJson(url, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {}
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

const useAppStore = create((set, get) => ({
  // ────────────────────────────────
  // Active vehicle type (SEDAN / SUV / LUXURY / HATCHBACK ...)
  // ────────────────────────────────
  activeVehicleType: "SEDAN",

  setActiveVehicleType: (type) => {
    set({ activeVehicleType: (type || "SEDAN").toUpperCase() });
  },

  /** Price by the user's selected car: its segment (SUV, LUXURY…) picks the price row. */
  setVehicleSegment: (segment) => {
    const type = priceTypeForSegment(segment);
    if (type && type !== get().activeVehicleType) set({ activeVehicleType: type });
  },

  // The user's current position { lat, lng } — used for "x km away" and nearest-first lists
  userLocation: null,
  setUserLocation: (loc) => {
    if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return;
    const cur = get().userLocation;
    if (cur && Math.abs(cur.lat - loc.lat) < 1e-4 && Math.abs(cur.lng - loc.lng) < 1e-4) return;
    set({ userLocation: { lat: loc.lat, lng: loc.lng } });
  },

  // Home: show "services" or "garages" first
  homePriority: "services",
  setHomePriority: (p) => {
    const v = p === "garages" ? "garages" : "services";
    set({ homePriority: v });
    AsyncStorage.setItem(HOME_PRIORITY_KEY, v).catch(() => {});
  },
  hydrateHomePriority: async () => {
    try {
      const v = await AsyncStorage.getItem(HOME_PRIORITY_KEY);
      if (v === "garages" || v === "services") set({ homePriority: v });
    } catch {}
  },

  hydrateVehicleType: async () => {
    try {
      const vehicle = await getSelectedVehicle();
      get().setVehicleSegment(vehicle?.model?.segment);
    } catch (e) {
      console.log("hydrateVehicleType error:", e?.message);
    }
  },

  // ────────────────────────────────
  // Garages cache — the closest thing to "lazy fetch by ID" your
  // backend currently supports (single bulk CRM fetch, cached here).
  // ────────────────────────────────
  garages: [],
  garageLoading: false,
  garageError: null,
  garagesAt: 0, // when the list was last loaded

  /**
   * Loads garages once. With { maxAgeMs }, also reloads a list older than that, in the
   * background: the current list stays on screen until the new one arrives (so a service
   * a garage makes live in the CRM shows up without restarting the app).
   */
  hydrateGarages: async ({ maxAgeMs } = {}) => {
    const { garages, garageLoading, garagesAt } = get();
    if (garageLoading) return;
    const stale = maxAgeMs != null && Date.now() - garagesAt > maxAgeMs;
    if (garages.length && !stale) return; // already loaded and fresh enough
    const background = garages.length > 0;

    const url = `${BASE_URL}/external/users`;
    set({ garageLoading: !background, garageError: null });

    // Try twice — the first call may just wake the server up
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const { ok, status, data } = await getJson(url);
        if (!ok) {
          if (background) {
            set({ garageLoading: false }); // keep showing the list we have
            return;
          }
          if (__DEV__)
            console.log(`Garages request failed (${status}):`, data?.message);
          if (attempt < 2 && status >= 500) {
            await wait(2000);
            continue;
          }
          set({
            garages: [],
            garageLoading: false,
            garageError:
              data?.message || `Couldn't load workshops (error ${status}).`,
          });
          return;
        }

        const rawList = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [];
        // Only garages that have at least one active service
        const filtered = rawList.filter(
          (g) => Array.isArray(g.services) && g.services.length > 0,
        );
        set({
          garages: filtered,
          garageLoading: false,
          garageError: null,
          garagesAt: Date.now(),
        });
        return;
      } catch (e) {
        if (__DEV__) console.log("Garages request error:", e?.message);
        if (attempt < 2) {
          await wait(2000);
          continue;
        }
        if (background) {
          set({ garageLoading: false }); // keep showing the list we have
          return;
        }
        set({
          garages: [],
          garageLoading: false,
          garageError:
            e?.name === "AbortError"
              ? "The server is taking too long. Pull down to refresh."
              : "Can't reach the server. Check your internet and pull down to refresh.",
        });
      }
    }
  },

  refreshGarages: async () => {
    set({ garages: [] }); // force hydrateGarages to actually refetch
    await get().hydrateGarages();
  },

  /** Resolve a garageId (string/number, from route params) to the full
   * cached garage object. Returns null if not yet hydrated — callers
   * should show a loading/empty state and can call hydrateGarages(). */
  getGarageById: (garageId) => {
    return (
      get().garages.find(
        (g) => String(g.id ?? g.userId) === String(garageId),
      ) || null
    );
  },

  // ❌ REMOVED: cart used to live here, but your app already has a real,
  // working, AsyncStorage-persisted cart in CartProvider.jsx / useCart.js
  // (CartContext), which CartScreen/CartBar/checkout already read from.
  // Duplicating cart state here was the bug that made "Add to Cart" look
  // like it silently failed — items were going into this store instead,
  // which nothing else ever read. Use useCart() for all cart operations;
  // this store is vehicle type + garages cache only.
}));

export default useAppStore;
