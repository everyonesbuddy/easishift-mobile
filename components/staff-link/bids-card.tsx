import { useFocusEffect } from "expo-router";
import type { AxiosInstance } from "axios";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { Button, Card, Chip, Notice, type NoticeValue, kit } from "@/components/ios/kit";
import { IOS, apiError, tint } from "@/constants/ios";

type Slot = {
  _id: string;
  name: string;
  detail?: string;
  startDate?: string;
  endDate?: string;
  remaining: number;
};

type Bid = {
  _id: string;
  kind: "shift" | "vacation";
  name: string;
  description?: string;
  status: "open" | "closed" | "published";
  turnMinutes: number;
  picksPerPerson: number;
  me: {
    position: number;
    status: "waiting" | "picking" | "picked" | "passed" | "skipped" | "done";
    turnStartedAt?: string | null;
    picks: string[];
    peopleAhead: number;
  } | null;
  slots: Slot[];
};

const timeLeft = (bid: Bid) => {
  if (!bid.me?.turnStartedAt) return "";
  const end = new Date(bid.me.turnStartedAt).getTime() + bid.turnMinutes * 60000;
  const mins = Math.max(0, Math.round((end - Date.now()) / 60000));
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min left` : `${mins} min left`;
};

/**
 * Shift and vacation bids on the staff side (same as the web staff link):
 * where I am in line, and the slots to pick from when it's my turn.
 * Shows nothing when there are no bids for me.
 */
export default function BidsCard({ client, refreshKey }: { client: AxiosInstance | null; refreshKey?: number }) {
  const [bids, setBids] = useState<Bid[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<NoticeValue>(null);
  // Picking can't be undone, so ask once more in the card itself.
  const [confirm, setConfirm] = useState<{ bidId: string; slot?: Slot; pass?: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!client) return;
    try {
      const res = await client.get("/bids");
      setBids(Array.isArray(res.data) ? res.data : []);
    } catch {
      setBids([]);
    }
  }, [client]);

  // Reloads on focus, every 30 s, and when the screen is pulled to refresh.
  useFocusEffect(
    useCallback(() => {
      void load();
      const t = setInterval(() => void load(), 30000);
      return () => clearInterval(t);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load, refreshKey]),
  );

  const act = async (bid: Bid, path: "pick" | "pass", body?: object) => {
    if (!client) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await client.post(`/bids/${bid._id}/${path}`, body || {});
      setBids((cur) => cur.map((b) => (b._id === bid._id ? res.data : b)));
      setNotice({ kind: "success", text: path === "pick" ? "Picked. You'll get your results when the bid closes." : "Turn passed. The next person goes." });
    } catch (err) {
      setNotice({ kind: "error", text: apiError(err, "That didn't work. Try again.") });
      void load();
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const shown = bids.filter((b) => b.me && (b.status === "open" || b.status === "published"));
  if (!shown.length) return null;

  return (
    <View style={{ gap: 12 }}>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {shown.map((bid) => {
        const me = bid.me!;
        const myTurn = bid.status === "open" && me.status === "picking";
        const mine = bid.slots.filter((s) => me.picks.includes(String(s._id)));
        const asking = confirm?.bidId === bid._id ? confirm : null;
        return (
          <Card key={bid._id} style={[{ gap: 6 }, myTurn && { borderColor: IOS.blue, borderWidth: 2 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[kit.caption, { flex: 1, fontSize: 13 }]}>{bid.kind === "vacation" ? "Vacation bid" : "Shift bid"}</Text>
              {myTurn && <Chip label="Your turn" color={IOS.blue} />}
              {bid.status === "published" && <Chip label="Results out" color={IOS.green} textColor={IOS.greenText} />}
            </View>
            <Text style={kit.title}>{bid.name}</Text>
            {bid.description ? <Text style={kit.muted}>{bid.description}</Text> : null}

            {mine.length > 0 && (
              <Text style={kit.body}>
                {bid.status === "published" ? "You got: " : "Your pick: "}
                <Text style={{ fontWeight: "700" }}>{mine.map((s) => s.name).join(", ")}</Text>
              </Text>
            )}

            {bid.status === "open" && !myTurn && (
              <Text style={kit.muted}>
                {me.status === "waiting"
                  ? me.peopleAhead === 0
                    ? "You're next. We'll text you when it's your turn."
                    : `You're #${me.position} in line, ${me.peopleAhead} ${me.peopleAhead === 1 ? "person" : "people"} ahead of you. We'll text you when it's your turn.`
                  : me.status === "skipped"
                    ? "Your time to pick ran out. Ask your supervisor if you still want to pick."
                    : me.status === "picked" && bid.picksPerPerson > me.picks.length
                      ? `You'll get another turn next round (${me.picks.length} of ${bid.picksPerPerson} picked).`
                      : "You're all set. Results come out when the bid closes."}
              </Text>
            )}

            {myTurn && asking && (
              <View style={{ gap: 10, marginTop: 6, padding: 12, borderRadius: IOS.radius.cell, backgroundColor: tint(IOS.blue, 0.08) }}>
                <Text style={kit.body}>
                  {asking.pass ? "Pass your turn? The next person goes." : `Pick ${asking.slot?.name}? You can't change it after.`}
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button kind="gray" title="Cancel" style={{ flex: 1 }} disabled={busy} onPress={() => setConfirm(null)} />
                  <Button
                    title={asking.pass ? "Pass" : "Pick it"}
                    style={{ flex: 1 }}
                    busy={busy}
                    onPress={() => (asking.pass ? act(bid, "pass") : act(bid, "pick", { slotId: asking.slot?._id }))}
                  />
                </View>
              </View>
            )}

            {myTurn && !asking && (
              <View style={{ gap: 8, marginTop: 6 }}>
                <Text style={[kit.body, { fontWeight: "600" }]}>
                  Pick your {bid.kind === "vacation" ? "vacation period" : "slot"}
                  {bid.picksPerPerson > 1 ? ` (${me.picks.length + 1} of ${bid.picksPerPerson})` : ""}
                </Text>
                {timeLeft(bid) ? <Text style={{ color: IOS.orangeText, fontSize: 13 }}>{timeLeft(bid)}</Text> : null}
                {bid.slots.map((s) => {
                  const taken = me.picks.includes(String(s._id));
                  const full = s.remaining === 0;
                  return (
                    <View
                      key={s._id}
                      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: IOS.radius.cell, backgroundColor: IOS.canvas, opacity: full || taken ? 0.5 : 1 }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[kit.body, { fontWeight: "600" }]}>{s.name}</Text>
                        <Text style={kit.caption}>
                          {bid.kind === "vacation" ? `${s.startDate} to ${s.endDate}` : s.detail || ""}
                          {` · ${full ? "full" : `${s.remaining} left`}`}
                        </Text>
                      </View>
                      <Button small title="Pick" disabled={busy || full || taken} onPress={() => setConfirm({ bidId: bid._id, slot: s })} />
                    </View>
                  );
                })}
                <Button kind="plain" small title="Pass my turn" disabled={busy} onPress={() => setConfirm({ bidId: bid._id, pass: true })} />
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}
