// Data hooks for the used-vehicle screens. Keys include the user id, so one
// person's cart, requests and chats never show after another person logs in.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "@react-navigation/native";
import { useAuth } from "../../providers/AuthProvider";
import { useLoginSheet } from "../../providers/LoginSheetProvider";
import { usedVehiclesApi as used } from "../../services/usedVehicles.service";

export const ROOT = "used-vehicles";
/** The bottom tab that lists every vehicle */
export const BUY_TAB = "/(tabs)/buy-vehicle";

/** Reads that belong to the logged-in user; refreshed when the screen opens */
function useMine(name, fn, options) {
  const { user } = useAuth();
  const focused = useIsFocused();
  return useQuery({
    queryKey: [ROOT, user?.id, name],
    queryFn: fn,
    enabled: Boolean(user?.id) && focused,
    staleTime: 0,
    ...options,
  });
}

export const useVehicleDetail = (id) => {
  const { user } = useAuth();
  const focused = useIsFocused();
  return useQuery({
    queryKey: [ROOT, user?.id, "detail", id],
    queryFn: () => used.detail(id),
    enabled: Boolean(id) && focused,
    staleTime: 10000,
  });
};
export const useVehicleCart = () => useMine("cart", used.cart);
export const useMyRequests = () => useMine("requests", used.requests);
export const useChats = () =>
  useMine("chats", used.chats, { refetchInterval: 15000 });
export const useMessages = (id) =>
  useMine(`messages-${id}`, () => used.messages(id), { refetchInterval: 4000 });

// Selling
export const useSeller = () => useMine("seller", used.seller);
export const useMyVehicles = () => useMine("my-vehicles", used.myVehicles);
export const useBuyerRequests = () =>
  useMine("buyer-requests", used.buyerRequests);
export const useMyVehicle = (id) =>
  useMine(`my-vehicle-${id}`, () => used.myVehicle(id), {
    enabled: Boolean(id),
    gcTime: 0, // the form must always start from the saved vehicle
  });

/** Run an action, then refresh everything of this user (cart, requests, chats, details) */
export function useAction(fn, options = {}) {
  const client = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: fn,
    ...options,
    onSuccess: (...args) => {
      client.invalidateQueries({ queryKey: [ROOT, user?.id] });
      return options.onSuccess?.(...args);
    },
  });
}

/** requireLogin(() => ...) opens the login sheet first when needed */
export function useRequireLogin() {
  const { user } = useAuth();
  const { openLoginSheet } = useLoginSheet();
  return (action) => (user ? action() : openLoginSheet());
}

// Pull-to-refresh props. Shows the spinner only when the user pulls: when a
// list reloads by itself behind another screen, iOS can leave it spinning.
export const usePullToRefresh = (refetch) => {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };
  return { refreshing, onRefresh };
};
