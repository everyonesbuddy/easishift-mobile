import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { Button, Card, Chip, Empty, Loading, Notice, type NoticeValue, Segmented, kit } from "@/components/ios/kit";
import api from "@/config/api";
import { otLabel } from "@/config/industries";
import { getDisplayTimeZone } from "@/config/timezone";
import { IOS, apiError, toLabel } from "@/constants/ios";
import { useAuth } from "@/context/auth-context";

type Request = {
  _id: string;
  status: "pending" | "approved" | "denied";
  createdAt: string;
  staffId?: { _id: string; name?: string; rank?: string | null } | null;
  coverageId?: { role?: string; unitArea?: string | null; startTime?: string; endTime?: string; otCode?: string | null } | null;
};

type Tab = "pending" | "approved" | "denied";

/**
 * Overtime pickups that need a supervisor: someone asked to pick up an
 * open shift for a role that needs approval (Facility Preferences).
 */
export default function PickupApprovalsScreen() {
  const { can, facilityPreferences } = useAuth();
  const canManage = can("schedule.manage");
  const timeZone = getDisplayTimeZone(facilityPreferences as never);
  const [tab, setTab] = useState<Tab>("pending");
  const [rows, setRows] = useState<Request[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeValue>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (which: Tab = tab) => {
      try {
        const res = await api.get("/pickup-requests", { params: { status: which } });
        setRows(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setRows((prev) => prev || []);
        setNotice({ kind: "error", text: apiError(err, "Couldn't load overtime requests") });
      }
    },
    [tab],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const when = (c: Request["coverageId"]) => {
    if (!c?.startTime) return "";
    const day = new Date(c.startTime).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone });
    const t = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone }) : "");
    return `${day}, ${t(c.startTime)} – ${t(c.endTime)}`;
  };

  const decide = async (r: Request, action: "approve" | "deny") => {
    setBusyId(r._id);
    setNotice(null);
    try {
      await api.post(`/pickup-requests/${r._id}/${action}`);
      const name = r.staffId?.name || "They";
      setNotice({
        kind: "success",
        text: action === "approve" ? `${name} has the shift. They'll get a message.` : `Declined. ${name} will get a message.`,
      });
      await load();
    } catch (err) {
      setNotice({ kind: "error", text: apiError(err, action === "approve" ? "Couldn't approve it" : "Couldn't decline it") });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView
      style={kit.screen}
      contentContainerStyle={kit.content}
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
      <Text style={kit.largeTitle}>Overtime requests</Text>
      <Segmented<Tab>
        value={tab}
        onChange={(v) => {
          setTab(v);
          setRows(null);
          void load(v);
        }}
        options={[
          { value: "pending", label: "Waiting" },
          { value: "approved", label: "Approved" },
          { value: "denied", label: "Declined" },
        ]}
      />
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty
          title={tab === "pending" ? "Nothing waiting" : "Nothing here yet"}
          body={tab === "pending" ? "When someone asks to pick up overtime that needs a supervisor, it shows up here." : undefined}
        />
      ) : (
        rows.map((r) => {
          const c = r.coverageId;
          return (
            <Card key={r._id} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={[kit.title, { flex: 1 }]}>
                  {r.staffId?.name || "(removed)"}
                  {r.staffId?.rank ? <Text style={kit.muted}>{`  ${r.staffId.rank}`}</Text> : null}
                </Text>
                {c?.otCode ? <Chip label={otLabel(c.otCode)} color={IOS.purple} /> : null}
              </View>
              <Text style={kit.body}>{when(c) || "Shift no longer exists"}</Text>
              <Text style={kit.muted}>
                {toLabel(c?.role)}
                {c?.unitArea ? ` · ${toLabel(c.unitArea)}` : ""}
              </Text>
              {r.status === "pending" && canManage && (
                <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                  <Button kind="gray" title="Decline" style={{ flex: 1 }} disabled={Boolean(busyId)} busy={busyId === r._id} onPress={() => decide(r, "deny")} />
                  <Button title="Approve" style={{ flex: 1 }} disabled={Boolean(busyId)} busy={busyId === r._id} onPress={() => decide(r, "approve")} />
                </View>
              )}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
