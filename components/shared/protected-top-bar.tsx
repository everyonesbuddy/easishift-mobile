import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CommunitySheet from "@/components/group/community-sheet";
import { useGroup } from "@/components/group/use-group";
import { IOS } from "@/constants/ios";
import { useAuth } from "@/context/auth-context";

/**
 * Facility name above the scheduler screens. For group people it's also
 * the community switcher: group name above, tap to open another community.
 */
export default function ProtectedTopBar() {
  const { tenant, session } = useAuth();
  const insets = useSafeAreaInsets();
  const inGroup = Boolean(session?.groupRole);
  const { group } = useGroup(inGroup, String(tenant?._id || ""));
  const [open, setOpen] = useState(false);

  if (!inGroup) {
    return (
      <View style={[styles.bar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <Text style={styles.name} numberOfLines={1}>
          {tenant?.name || "WiserShifts"}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.bar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${tenant?.name || "Community"}. Switch community`}
        style={({ pressed }) => [styles.switcher, pressed && { opacity: 0.6 }]}
        hitSlop={8}
      >
        <View style={{ flexShrink: 1 }}>
          {group?.group?.name ? (
            <Text style={styles.groupName} numberOfLines={1}>
              {group.group.name.toUpperCase()}
            </Text>
          ) : null}
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: IOS.ink }]} numberOfLines={1}>
              {tenant?.name || "WiserShifts"}
            </Text>
            <Feather name="chevron-down" size={16} color={IOS.secondary} />
          </View>
        </View>
      </Pressable>
      <CommunitySheet open={open} onClose={() => setOpen(false)} group={group} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingBottom: 6, backgroundColor: IOS.canvas },
  name: { fontSize: 15, fontWeight: "600", color: IOS.secondary, flexShrink: 1 },
  switcher: { alignSelf: "flex-start", maxWidth: "100%" },
  groupName: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6, color: IOS.secondary },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
});
