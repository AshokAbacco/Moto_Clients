// Chat with one seller about one vehicle, including price offers.
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import Toast from "react-native-toast-message";
import { useTheme } from "../../hooks/useTheme";
import { usedVehiclesApi as used } from "../../services/usedVehicles.service";
import { formatPrice } from "../gostore/utils/price";
import { useAction, useMessages } from "./hooks";
import {
  BottomSheet,
  dateText,
  HeaderIcon,
  QueryGate,
  ReportSheet,
  Screen,
  toastError,
  useOpenVehicle,
  VehiclePhoto,
  VehicleTag,
} from "./ui";

const clock = (t) =>
  new Date(t).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });

function Bubble({ message: m, showDay }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const color = m.mine ? c.onPrimary : c.text;
  return (
    <View>
      {showDay && (
        <Text style={[styles.day, { color: c.textSecondary }]}>
          {dateText(m.time)}
        </Text>
      )}
      <View
        style={[
          styles.bubble,
          m.mine
            ? { alignSelf: "flex-end", backgroundColor: c.primary }
            : {
                alignSelf: "flex-start",
                backgroundColor: c.surface,
                borderWidth: 1,
                borderColor: c.border,
              },
        ]}
      >
        {m.offerPrice ? (
          <>
            <Text style={[styles.offerLabel, { color }]}>Price offer</Text>
            <Text style={[styles.offer, { color }]}>
              {formatPrice(m.offerPrice)}
            </Text>
          </>
        ) : (
          <Text selectable style={[styles.text, { color }]}>
            {m.text}
          </Text>
        )}
        <Text style={[styles.time, { color, opacity: 0.75 }]}>
          {clock(m.time)}
        </Text>
      </View>
    </View>
  );
}

function Composer({ id }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [draft, setDraft] = useState("");
  const [offerMode, setOfferMode] = useState(false);
  const send = useAction((body) => used.sendMessage(id, body), {
    onSuccess: () => {
      setDraft("");
      setOfferMode(false);
    },
    onError: toastError, // the draft stays in the box
  });
  const value = offerMode ? Number(draft) : draft.trim();
  const canSend = Boolean(value) && !send.isPending;

  return (
    <View
      style={[
        styles.composer,
        { backgroundColor: c.surface, borderTopColor: c.border },
      ]}
    >
      <Pressable
        onPress={() => {
          setOfferMode((o) => !o);
          setDraft("");
        }}
        accessibilityRole="button"
        accessibilityLabel="Send a price offer"
        accessibilityState={{ selected: offerMode }}
        style={[
          styles.offerBtn,
          {
            borderColor: offerMode ? c.success : c.border,
            backgroundColor: offerMode ? c.success : c.surface,
          },
        ]}
      >
        <Text
          style={[
            styles.offerBtnText,
            { color: offerMode ? "#FFFFFF" : c.text },
          ]}
        >
          ₹ Offer
        </Text>
      </Pressable>
      <TextInput
        key={offerMode ? "offer" : "text"}
        value={draft}
        onChangeText={(t) => setDraft(offerMode ? t.replace(/\D/g, "") : t)}
        autoFocus={offerMode}
        keyboardType={offerMode ? "number-pad" : "default"}
        maxLength={offerMode ? 10 : 2000}
        multiline={!offerMode}
        placeholder={offerMode ? "Your price" : "Type a message"}
        placeholderTextColor={c.textSecondary}
        style={[
          styles.input,
          {
            color: c.text,
            borderColor: c.border,
            backgroundColor: c.background,
          },
        ]}
      />
      <Pressable
        disabled={!canSend}
        onPress={() =>
          send.mutate(offerMode ? { offerPrice: value } : { text: value })
        }
        accessibilityRole="button"
        accessibilityLabel="Send"
        style={[
          styles.send,
          { backgroundColor: c.primary, opacity: canSend ? 1 : 0.4 },
        ]}
      >
        <Ionicons name="send" size={18} color={c.onPrimary} />
      </Pressable>
    </View>
  );
}

function ChatBody({ id, conversation, messages }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const openVehicle = useOpenVehicle();
  const v = conversation.vehicle;
  const newestFirst = [...messages].reverse();
  const last = messages[messages.length - 1];

  // Opened, or a new message arrived while open: tell the server it was read
  useEffect(() => {
    if (last && !last.mine) used.markRead(id).catch(() => {});
  }, [id, last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {v && (
        <Pressable
          onPress={() => openVehicle(v.id)}
          accessibilityRole="button"
          style={[
            styles.vehicle,
            { backgroundColor: c.surface, borderBottomColor: c.border },
          ]}
        >
          <VehiclePhoto uri={v.image} style={styles.vehiclePhoto} />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={[styles.vehicleTitle, { color: c.text }]}
            >
              {v.title}
            </Text>
            <Text style={[styles.text, { color: c.text }]}>
              {formatPrice(v.price)}
            </Text>
          </View>
          {!v.live && <VehicleTag vehicle={v} />}
        </Pressable>
      )}
      <Text
        style={[styles.safety, { backgroundColor: c.warningSoft, color: c.text }]}
      >
        Never pay in advance. See the vehicle first.
      </Text>
      {messages.length ? (
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(m) => m.id}
          renderItem={({ item, index }) => (
            <Bubble
              message={item}
              showDay={
                dateText(item.time) !== dateText(newestFirst[index + 1]?.time)
              }
            />
          )}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      ) : (
        <View style={styles.empty}>
          <Text style={[styles.text, { color: c.textSecondary }]}>
            Ask about the vehicle or send a price offer.
          </Text>
        </View>
      )}
      {conversation.blocked ? (
        <Text
          style={[
            styles.blocked,
            { color: c.textSecondary, backgroundColor: c.surface },
          ]}
        >
          {conversation.blockedByMe
            ? "You blocked this person. Unblock them from the menu to send messages."
            : "You can't message this person."}
        </Text>
      ) : (
        <Composer id={id} />
      )}
    </KeyboardAvoidingView>
  );
}

export default function UsedVehicleChatScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { id } = useLocalSearchParams();
  const query = useMessages(id);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const conversation = query.data?.conversation;
  const blockedByMe = conversation?.blockedByMe;

  const block = useAction(() => used.setBlocked(id, !blockedByMe), {
    onSuccess: () =>
      Toast.show({
        type: "success",
        text1: blockedByMe ? "Unblocked" : "Blocked",
      }),
    onError: toastError,
  });

  const askBlock = () => {
    setMenu(false);
    if (blockedByMe) return block.mutate();
    Alert.alert(
      "Block this person?",
      "You won't be able to message each other.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Block", style: "destructive", onPress: () => block.mutate() },
      ],
    );
  };

  const menuItems = [
    [blockedByMe ? "Unblock" : "Block", "ban-outline", askBlock],
    [
      "Report",
      "flag-outline",
      () => {
        setMenu(false);
        // iOS can't open a second sheet while the first is closing
        setTimeout(() => setReporting(true), 400);
      },
    ],
  ];

  return (
    <Screen
      title={conversation?.otherName || "Chat"}
      subtitle={conversation?.otherRole}
      right={
        conversation ? (
          <HeaderIcon
            icon="ellipsis-vertical"
            label="Block or report"
            onPress={() => setMenu(true)}
          />
        ) : null
      }
    >
      <QueryGate query={query} loginText="Log in to chat with sellers">
        {(data) => (
          <ChatBody
            id={id}
            conversation={data.conversation}
            messages={data.messages}
          />
        )}
      </QueryGate>

      <BottomSheet
        visible={menu}
        title={conversation?.otherName}
        onClose={() => setMenu(false)}
      >
        {menuItems.map(([label, icon, onPress]) => (
          <Pressable
            key={label}
            onPress={onPress}
            accessibilityRole="button"
            style={styles.menuItem}
          >
            <Ionicons name={icon} size={20} color={c.danger} />
            <Text style={[styles.menuText, { color: c.danger }]}>{label}</Text>
          </Pressable>
        ))}
      </BottomSheet>
      <ReportSheet
        kind="user"
        visible={reporting}
        onClose={() => setReporting(false)}
        send={(body) => used.reportUser(id, body)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  vehicle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  vehiclePhoto: { width: 56, height: 42, borderRadius: 8 },
  vehicleTitle: { fontSize: 14, fontWeight: "700" },
  safety: { fontSize: 12, textAlign: "center", paddingVertical: 6 },
  list: { padding: 14, gap: 8 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  day: { fontSize: 12, textAlign: "center", marginVertical: 10 },
  bubble: {
    maxWidth: "80%",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  text: { fontSize: 15, lineHeight: 21 },
  offerLabel: { fontSize: 12, fontWeight: "600" },
  offer: { fontSize: 20, fontWeight: "800" },
  time: { fontSize: 11, textAlign: "right", marginTop: 2 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  offerBtn: {
    height: 44,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  offerBtnText: { fontSize: 13, fontWeight: "700" },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  blocked: { fontSize: 14, textAlign: "center", padding: 16 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 50,
  },
  menuText: { fontSize: 16, fontWeight: "600" },
});
