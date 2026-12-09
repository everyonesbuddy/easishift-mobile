import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, Empty, Loading, Notice, type NoticeValue, SectionLabel, kit } from "@/components/ios/kit";
import api from "@/config/api";
import { IOS, apiError, tint } from "@/constants/ios";
import { useAuth } from "@/context/auth-context";

type Today = { required: number; filled: number; open: number; callOuts: number };
type Building = {
  _id: string;
  name: string;
  status: "needs_help" | "watch" | "ok";
  setupDone: boolean;
  today: Today;
  openNext48: number;
  overtime: { hours: number; people: number };
  nextWeek: "published" | "draft" | "not_started";
};
type Issue = { severity: "high" | "medium" | "low"; text: string; detail?: string; buildingId: string; building: string };
type Overview = {
  group?: { name?: string };
  totals: { buildings: number; today: Today; openNext48: number; overtime: { hours: number; people: number }; nextWeekNotSent: number };
  attention: Issue[];
  buildings: Building[];
};

const STATUS = {
  needs_help: { label: "Needs help", color: IOS.red, text: IOS.redText },
  watch: { label: "Watch", color: IOS.orange, text: IOS.orangeText },
  ok: { label: "On track", color: IOS.green, text: IOS.greenText },
} as const;
const SEVERITY_COLOR = { high: IOS.redText, medium: IOS.orangeText, low: IOS.secondary } as const;
const NEXT_WEEK = { published: "Next week sent", draft: "Next week in draft", not_started: "Next week not started" } as const;

/**
 * Group people on the go: every community today, what needs attention,
 * and a tap to open a community. Read-only; managing the group is on the web.
 */
export default function GroupScreen() {
  const { session, tenant, switchCommunity } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<Overview | null>(null);
  const [notice, setNotice] = useState<NoticeValue>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(
    () =>
      api.get("/groups/overview").then(
        (res) => {
          setData(res.data as Overview);
          setNotice(null);
        },
        (err) => setNotice({ kind: "error", text: apiError(err, "Couldn't load the group") }),
      ),
    [],
  );

  const groupRole = session?.groupRole;
  useEffect(() => {
    if (!groupRole) return;
    api.get("/groups/overview").then(
      (res) => setData(res.data as Overview),
      (err) => setNotice({ kind: "error", text: apiError(err, "Couldn't load the group") }),
    );
  }, [groupRole]);

  const openCommunity = async (id: string) => {
    if (id === String(tenant?._id || "")) return router.replace("/schedule");
    setOpening(id);
    try {
      await switchCommunity(id);
      router.replace("/schedule");
    } catch (err) {
      setNotice({ kind: "error", text: apiError(err, "Couldn't open that community") });
      setOpening(null);
    }
  };

  if (!session?.groupRole) {
    return (
      <View style={[kit.screen, { padding: 16 }]}>
        <Empty title="Not part of a group" body="The group overview is for people with a group role." />
      </View>
    );
  }

  const t = data?.totals;
  const attention = data?.attention.filter((i) => i.severity !== "low") || [];
  const shown = showAll ? attention : attention.slice(0, 4);

  return (
    <View style={kit.screen}>
      <ScrollView
        contentContainerStyle={[kit.content, { paddingTop: 12 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <Text style={kit.largeTitle}>Group</Text>
        {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
        {!data ? (
          !notice && <Loading />
        ) : (
          <>
            <View style={styles.tiles}>
              <Tile value={`${t!.today.filled}/${t!.today.required}`} label="Filled today" />
              <Tile value={String(t!.today.open)} label="Open today" color={t!.today.open ? IOS.redText : undefined} />
              <Tile value={String(t!.openNext48)} label="Open next 2 days" color={t!.openNext48 ? IOS.orangeText : undefined} />
              <Tile value={`${t!.overtime.hours}h`} label="Overtime this week" color={t!.overtime.hours ? IOS.orangeText : undefined} />
            </View>

            {attention.length > 0 && (
              <View>
                <SectionLabel>{`Needs attention (${attention.length})`}</SectionLabel>
                <Card padded={false}>
                  {shown.map((i, n) => (
                    <Pressable
                      key={`${i.buildingId}-${n}`}
                      onPress={() => openCommunity(String(i.buildingId))}
                      style={({ pressed }) => [styles.issue, n > 0 && styles.border, pressed && { backgroundColor: IOS.fill }]}
                    >
                      <View style={[styles.dot, { backgroundColor: SEVERITY_COLOR[i.severity] }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.issueText}>{i.text}</Text>
                        {i.detail ? <Text style={kit.caption}>{i.detail}</Text> : null}
                      </View>
                    </Pressable>
                  ))}
                </Card>
                {attention.length > 4 && (
                  <Pressable onPress={() => setShowAll((v) => !v)} style={{ paddingVertical: 8, paddingHorizontal: 4 }}>
                    <Text style={{ color: IOS.blue, fontSize: 14 }}>{showAll ? "Show fewer" : `Show all ${attention.length}`}</Text>
                  </Pressable>
                )}
              </View>
            )}

            <View>
              <SectionLabel>{`Communities (${data.buildings.length})`}</SectionLabel>
              <Card padded={false}>
                {data.buildings.map((b, n) => {
                  const s = STATUS[b.status] || STATUS.ok;
                  const here = String(b._id) === String(tenant?._id || "");
                  return (
                    <Pressable
                      key={b._id}
                      disabled={Boolean(opening)}
                      onPress={() => openCommunity(String(b._id))}
                      style={({ pressed }) => [styles.community, n > 0 && styles.border, pressed && { backgroundColor: IOS.fill }]}
                      accessibilityLabel={`${b.name}, ${s.label}. Open`}
                    >
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={styles.communityName} numberOfLines={1}>
                            {b.name}
                          </Text>
                          <View style={[styles.badge, { backgroundColor: tint(s.color, 0.14) }]}>
                            <Text style={[styles.badgeText, { color: s.text }]}>{s.label}</Text>
                          </View>
                        </View>
                        {b.setupDone ? (
                          <Text style={kit.caption}>
                            {`Today ${b.today.filled}/${b.today.required}`}
                            {b.today.open ? ` · ${b.today.open} open` : ""}
                            {b.today.callOuts ? ` · ${b.today.callOuts} call-out${b.today.callOuts === 1 ? "" : "s"}` : ""}
                            {b.openNext48 ? ` · ${b.openNext48} open next 2 days` : ""}
                            {b.overtime.hours ? ` · ${b.overtime.hours}h OT` : ""}
                          </Text>
                        ) : (
                          <Text style={kit.caption}>Still being set up</Text>
                        )}
                        {b.setupDone && <Text style={kit.caption}>{here ? `Open now · ${NEXT_WEEK[b.nextWeek]}` : NEXT_WEEK[b.nextWeek]}</Text>}
                      </View>
                      {opening === b._id ? <ActivityIndicator /> : <Feather name="chevron-right" size={18} color={IOS.tertiary} />}
                    </Pressable>
                  );
                })}
              </Card>
            </View>
            <Text style={[kit.caption, { paddingHorizontal: 4 }]}>
              Labor costs, the float pool and managing the group are on wisershifts.com.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Tile({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <Card style={styles.tile}>
      <Text style={[styles.tileValue, color ? { color } : null]}>{value}</Text>
      <Text style={kit.caption}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { flexGrow: 1, flexBasis: "45%", gap: 2, paddingVertical: 12 },
  tileValue: { fontSize: 22, fontWeight: "700", color: IOS.ink },
  issue: { flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingVertical: 11, alignItems: "flex-start" },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  issueText: { fontSize: 15, fontWeight: "600", color: IOS.ink },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: IOS.hairline },
  community: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  communityName: { fontSize: 16, fontWeight: "600", color: IOS.ink, flexShrink: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 11, fontWeight: "700" },
});
