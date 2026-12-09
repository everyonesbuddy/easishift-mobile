import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { Card, Loading, Notice, type NoticeValue, Row, SectionLabel, Sheet } from "@/components/ios/kit";
import { IOS, apiError } from "@/constants/ios";
import { useAuth } from "@/context/auth-context";

import type { MyGroup } from "./use-group";

/**
 * Group people: the group's communities, to open another one, and the way
 * to the group overview. Opened from the community name at the top.
 */
export default function CommunitySheet({ open, onClose, group }: { open: boolean; onClose: () => void; group: MyGroup | null }) {
  const { tenant, switchCommunity } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeValue>(null);
  const current = String(tenant?._id || group?.currentTenantId || "");

  const pick = async (id: string) => {
    if (id === current) return onClose();
    setBusy(id);
    setNotice(null);
    try {
      await switchCommunity(id);
      onClose();
      router.replace("/schedule");
    } catch (err) {
      setNotice({ kind: "error", text: apiError(err, "Couldn't open that community") });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={group?.group?.name || "Your group"} subtitle={group?.roleLabel}>
      <View style={{ gap: 14 }}>
        {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
        <Card padded={false}>
          <Row
            first
            title="Group overview"
            subtitle="Every community at a glance"
            left={<Feather name="grid" size={18} color={IOS.blue} />}
            right={<Feather name="chevron-right" size={18} color={IOS.tertiary} />}
            onPress={() => {
              onClose();
              router.push("/group");
            }}
          />
        </Card>
        <View>
          <SectionLabel>Communities</SectionLabel>
          {!group?.buildings ? (
            <Loading />
          ) : (
            <Card padded={false}>
              {group.buildings.map((b, i) => {
                const here = String(b._id) === current;
                return (
                  <Row
                    key={b._id}
                    first={i === 0}
                    title={b.name}
                    subtitle={here ? "Open now" : b.setupDone ? undefined : "Still being set up"}
                    left={<Feather name="home" size={18} color={here ? IOS.blue : IOS.secondary} />}
                    right={
                      busy === b._id ? (
                        <ActivityIndicator />
                      ) : here ? (
                        <Feather name="check" size={18} color={IOS.blue} />
                      ) : (
                        <Feather name="chevron-right" size={18} color={IOS.tertiary} />
                      )
                    }
                    onPress={busy ? undefined : () => pick(String(b._id))}
                  />
                );
              })}
            </Card>
          )}
        </View>
        <Text style={{ fontSize: 13, color: IOS.secondary, paddingHorizontal: 4 }}>
          Adding communities, group people and billing are on wisershifts.com.
        </Text>
      </View>
    </Sheet>
  );
}
