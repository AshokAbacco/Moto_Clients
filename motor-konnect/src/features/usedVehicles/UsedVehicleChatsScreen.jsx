// Chats with sellers.
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { BUY_TAB, useChats } from "./hooks";
import { dateText, Notice, QueryGate, Screen, VehiclePhoto } from "./ui";

export default function UsedVehicleChatsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const query = useChats();

  const renderItem = ({ item: chat }) => {
    const last = chat.lastMessage;
    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: "/used-vehicles/chats/[id]",
            params: { id: chat.id },
          })
        }
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: pressed ? c.primarySoft : c.surface,
            borderBottomColor: c.border,
          },
        ]}
      >
        <VehiclePhoto uri={chat.vehicle?.image} style={styles.photo} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.top}>
            <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
              {chat.otherName}
            </Text>
            <Text style={[styles.small, { color: c.textSecondary }]}>
              {dateText(last?.time || chat.updatedAt)}
            </Text>
          </View>
          <Text numberOfLines={1} style={[styles.small, { color: c.primary }]}>
            {chat.vehicle?.title}
          </Text>
          <View style={styles.top}>
            <Text
              numberOfLines={1}
              style={[
                styles.last,
                {
                  color: chat.unread ? c.text : c.textSecondary,
                  fontWeight: chat.unread ? "700" : "400",
                },
              ]}
            >
              {last
                ? `${last.mine ? "You: " : ""}${last.text}`
                : "No messages yet"}
            </Text>
            {chat.unread > 0 && (
              <View style={[styles.badge, { backgroundColor: c.danger }]}>
                <Text style={styles.badgeText}>{chat.unread}</Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <Screen title="Chats with sellers">
      <QueryGate query={query} loginText="Log in to chat with sellers">
        {({ conversations }) => (
          <FlatList
            data={conversations}
            keyExtractor={(chat) => chat.id}
            renderItem={renderItem}
            contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={
              <Notice
                icon="chatbubbles-outline"
                text="No chats yet. Open a vehicle and tap Chat with seller."
                action="Browse vehicles"
                onAction={() => router.dismissTo(BUY_TAB)}
              />
            }
          />
        )}
      </QueryGate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  photo: { width: 58, height: 58, borderRadius: 10 },
  top: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: 15, fontWeight: "700" },
  small: { fontSize: 12 },
  last: { flex: 1, fontSize: 14 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
});
